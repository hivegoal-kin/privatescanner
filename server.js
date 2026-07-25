const express = require('express');
const axios = require('axios');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const API_TOKEN = '52f66e8147f677a44f058067e7ffde6e6e7696a5';
const BASE_URL = 'https://sports.bzzoiro.com/api/v2';

app.use(cors());
const path = require('path');
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

let leagueCache = {};
let leagueCacheTime = 0;
const CACHE_TTL = 3600000;

async function fetchLeagues() {
    const now = Date.now();
    if (leagueCacheTime > 0 && (now - leagueCacheTime) < CACHE_TTL) {
        return leagueCache;
    }
    try {
        console.log('🔄 Fetching all leagues...');
        let allLeagues = [];
        let offset = 0;
        const limit = 200;
        let hasMore = true;
        while (hasMore) {
            const response = await axios.get(`${BASE_URL}/leagues/`, {
                headers: { 'Authorization': `Token ${API_TOKEN}`, 'Accept': 'application/json' },
                params: { limit, offset, include_inactive: true },
                timeout: 10000
            });
            const leagues = Array.isArray(response.data) ? response.data : [];
            allLeagues = allLeagues.concat(leagues);
            if (leagues.length < limit) hasMore = false;
            else offset += limit;
        }
        console.log(`📊 Fetched ${allLeagues.length} leagues total`);
        allLeagues.forEach(league => {
            if (league.id && league.name) {
                leagueCache[league.id] = league.name;
                leagueCache[String(league.id)] = league.name;
            }
        });
        leagueCacheTime = now;
        console.log(`✅ Cached ${Object.keys(leagueCache).length} league names`);
        return leagueCache;
    } catch (error) {
        console.error('❌ Error fetching leagues:', error.message);
        return leagueCache;
    }
}

function getToday() {
    return new Date().toISOString().split('T')[0];
}

app.get('/api/events', async (req, res) => {
    try {
        let { date_from, date_to, status, limit = 200 } = req.query;
        if (!date_from && !date_to) {
            const today = getToday();
            date_from = today;
            date_to = today;
        }

        const params = { limit: Math.min(parseInt(limit), 200) };
        if (date_from) params.date_from = date_from + 'T00:00:00Z';
        if (date_to) params.date_to = date_to + 'T23:59:59Z';
        if (status && status !== 'all') params.status = status;

        const response = await axios.get(`${BASE_URL}/events/`, {
            headers: { 'Authorization': `Token ${API_TOKEN}`, 'Accept': 'application/json' },
            params,
            timeout: 15000
        });

        let events = [];
        const data = response.data;
        if (Array.isArray(data)) events = data;
        else if (data && typeof data === 'object') {
            if (data.results && Array.isArray(data.results)) events = data.results;
            else if (data.events && Array.isArray(data.events)) events = data.events;
            else {
                for (const key in data) {
                    if (Array.isArray(data[key])) { events = data[key]; break; }
                }
            }
        }

        if (events.length === 0) return res.json([]);

        const filteredEvents = events.filter(event => {
            const eventDate = event.event_date ? event.event_date.split('T')[0] : null;
            if (!eventDate) return true;
            let keep = true;
            if (date_from && eventDate < date_from) keep = false;
            if (date_to && eventDate > date_to) keep = false;
            return keep;
        });

        if (filteredEvents.length === 0) return res.json([]);

        await fetchLeagues();

        const enrichedEvents = await Promise.all(
            filteredEvents.map(async (event) => {
                let leagueName = event.league_name || event.league || null;
                let country = event.country || null;  // ← ADD THIS LINE

                if (!leagueName && event.league_id) {
                    try {
                        const leagueResponse = await axios.get(`${BASE_URL}/leagues/${event.league_id}/`, {
                            headers: { 'Authorization': `Token ${API_TOKEN}`, 'Accept': 'application/json' },
                            timeout: 5000
                        });
                        if (leagueResponse.data) {
                            leagueName = leagueResponse.data.name || `League ${event.league_id}`;
                            country = leagueResponse.data.country || null;  // ← ADD THIS LINE
                            // Cache it
                            leagueCache[event.league_id] = leagueName;
                            leagueCache[String(event.league_id)] = leagueName;
                        }
                    } catch (error) {
                        console.log(`❌ Failed to fetch league ${event.league_id}`);
                    }
                }
                if (!leagueName) leagueName = 'Unknown League';

                let stats = {};
                let incidents = {};
                let homeSubs = null;
                let awaySubs = null;

                try {
                    const statsResponse = await axios.get(`${BASE_URL}/events/${event.id}/stats/`, {
                        headers: { 'Authorization': `Token ${API_TOKEN}`, 'Accept': 'application/json' },
                        timeout: 5000
                    });
                    stats = statsResponse.data || {};

                    const incidentsResponse = await axios.get(`${BASE_URL}/events/${event.id}/incidents/`, {
                        headers: { 'Authorization': `Token ${API_TOKEN}`, 'Accept': 'application/json' },
                        timeout: 5000
                    });
                    incidents = incidentsResponse.data || {};

                    if (incidents.incidents && Array.isArray(incidents.incidents)) {
                        let homeCount = 0;
                        let awayCount = 0;

                        incidents.incidents.forEach(inc => {
                            if (inc.type === 'substitution' || inc.type === 'sub') {
                                if (inc.is_home === true) homeCount++;
                                else if (inc.is_home === false) awayCount++;
                            }
                        });

                        // If home has substitutions, set home count, away gets 0
                        if (homeCount > 0) {
                            homeSubs = homeCount;
                            awaySubs = 0;
                        }

                        // If away has substitutions, set away count, home gets 0
                        if (awayCount > 0) {
                            awaySubs = awayCount;
                            // If home already has value, keep it, otherwise set to 0
                            if (homeSubs === null) homeSubs = 0;
                        }
                    }
                    // If no substitutions at all, keep as null → shows —

                } catch (error) {
                    console.log(`⚠️ No incidents data for event ${event.id}`);
                }

                return {
                    ...event,
                    league_name: leagueName,
                    country: country,
                    status: event.status,
                    momentum: stats.momentum || [],
                    momentum_home: stats.momentum?.home,
                    momentum_away: stats.momentum?.away,
                    possession_home: stats.stats?.home?.ball_possession ?? null,
                    possession_away: stats.stats?.away?.ball_possession ?? null,
                    passes_home: stats.stats?.home?.passes ?? null,
                    passes_away: stats.stats?.away?.passes ?? null,
                    accurate_passes_home: stats.stats?.home?.accurate_passes ?? null,
                    accurate_passes_away: stats.stats?.away?.accurate_passes ?? null,
                    pass_accuracy_home: stats.stats?.home?.pass_accuracy_pct ?? null,
                    pass_accuracy_away: stats.stats?.away?.pass_accuracy_pct ?? null,
                    total_tackles_home: stats.stats?.home?.total_tackles ?? null,
                    total_tackles_away: stats.stats?.away?.total_tackles ?? null,
                    tackles_won_home: stats.stats?.home?.tackles_won ?? null,
                    tackles_won_away: stats.stats?.away?.tackles_won ?? null,
                    interceptions_home: stats.stats?.home?.interceptions ?? null,
                    interceptions_away: stats.stats?.away?.interceptions ?? null,
                    clearances_home: stats.stats?.home?.clearances ?? null,
                    clearances_away: stats.stats?.away?.clearances ?? null,
                    xg_home: stats.stats?.home?.xg?.actual ?? null,
                    xg_away: stats.stats?.away?.xg?.actual ?? null,
                    shots_home: stats.stats?.home?.total_shots ?? null,
                    shots_away: stats.stats?.away?.total_shots ?? null,
                    shots_on_target_home: stats.stats?.home?.shots_on_target ?? null,
                    shots_on_target_away: stats.stats?.away?.shots_on_target ?? null,
                    blocked_shots_home: stats.stats?.home?.blocked_shots ?? null,
                    blocked_shots_away: stats.stats?.away?.blocked_shots ?? null,
                    duels_home: stats.stats?.home?.duels ?? null,
                    duels_away: stats.stats?.away?.duels ?? null,
                    aerial_duels_home: stats.stats?.home?.aerial_duels?.value ?? null,
                    aerial_duels_away: stats.stats?.away?.aerial_duels?.value ?? null,
                    corners_home: stats.stats?.home?.corner_kicks ?? null,
                    corners_away: stats.stats?.away?.corner_kicks ?? null,
                    free_kicks_home: stats.stats?.home?.free_kicks ?? null,
                    free_kicks_away: stats.stats?.away?.free_kicks ?? null,
                    throw_ins_home: stats.stats?.home?.throw_ins ?? null,
                    throw_ins_away: stats.stats?.away?.throw_ins ?? null,
                    goal_kicks_home: stats.stats?.home?.goal_kicks ?? null,
                    goal_kicks_away: stats.stats?.away?.goal_kicks ?? null,
                    attacks_home: stats.stats?.home?.attack ?? null,
                    attacks_away: stats.stats?.away?.attack ?? null,
                    dangerous_attacks_home: stats.stats?.home?.dangerous_attack ?? null,
                    dangerous_attacks_away: stats.stats?.away?.dangerous_attack ?? null,
                    fouls_home: stats.stats?.home?.fouls ?? null,
                    fouls_away: stats.stats?.away?.fouls ?? null,
                    yellow_cards_home: stats.stats?.home?.yellow_cards ?? null,
                    yellow_cards_away: stats.stats?.away?.yellow_cards ?? null,
                    red_cards_home: stats.stats?.home?.red_cards ?? null,
                    red_cards_away: stats.stats?.away?.red_cards ?? null,
                    offsides_home: stats.offsides?.home,
                    offsides_away: stats.offsides?.away,
                    gk_saves_home: stats.stats?.home?.goalkeeper_saves ?? null,
                    gk_saves_away: stats.stats?.away?.goalkeeper_saves ?? null,
                    big_saves_home: stats.stats?.home?.big_saves ?? null,
                    big_saves_away: stats.stats?.away?.big_saves ?? null,
                    goals_prevented_home: stats.stats?.home?.goals_prevented ?? null,
                    goals_prevented_away: stats.stats?.away?.goals_prevented ?? null,
                    substitutions_home: homeSubs,
                    substitutions_away: awaySubs
                };
            })
        );

        res.json(enrichedEvents);

    } catch (error) {
        console.error('❌ API Error:', error.message);
        res.json([]);
    }
});

app.listen(PORT, () => {
    console.log(`🚀 Server running at http://localhost:${PORT}`);
    console.log(`📡 /api/fixtures - with possession from event object`);
    console.log(`📡 /api/events - with possession from event object`);
});
