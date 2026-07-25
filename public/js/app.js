// AG Grid Configuration
let gridApi;
let gridColumnApi;
let rowData = [];
let expandedGroups = {};
let allMatchData = [];
let previousValues = {};
let updateInterval = null;
let isLoading = false;

// Column Definitions
const columnDefs = [
    {
        headerName: 'Time',
        field: 'timer',
        width: 80,
        pinned: null,
        minWidth: 80,
        maxWidth: 80,
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value || '—';
            const isUpdated = params.data && params.data._timerUpdated === true;
            let timerClass = '';

            // Apply different styles based on match state
            if (params.data) {
                if (params.data.is_upcoming) {
                    timerClass = 'timer-upcoming';
                } else if (params.data.is_live) {
                    timerClass = 'timer-live';
                } else {
                    timerClass = 'timer-finished';
                }
            }

            return `<div class="cell-row-double timer-value ${timerClass} ${isUpdated ? 'value-updated' : ''}">${val}</div>`;
        }
    },
    {
        headerName: 'Match',
        field: 'match',
        width: 200,
        pinned: null,
        minWidth: 200,
        maxWidth: 200,
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                const isExpanded = expandedGroups[params.data.league] !== false;
                const country = params.data.country || '';
                const countryFullName = getCountryFullName(country);
                const flag = getCountryFlag(countryFullName);

                // Check if flag is an emoji or image URL
                const isEmoji = flag === '🌍' || flag.startsWith('🇺') || flag.startsWith('🇬') || flag.match(/[\u{1F1E6}-\u{1F1FF}]/u);

                return `<div class="league-group-header-full" data-league="${params.data.league}" data-group="true">
                ${isEmoji ? `<span class="country-flag-emoji">${flag}</span>` : `<img src="${flag}" class="country-flag" alt="${countryFullName}" onerror="this.style.display='none'">`}
                ${countryFullName ? `<span class="league-country">${countryFullName}</span>` : ''}
                <span class="league-name">${params.data.league}</span>
                <span class="league-count">(${params.data.groupCount})</span>
            </div>`;
            }

            const data = params.data;
            const homeTeam = data.home_team || '—';
            const awayTeam = data.away_team || '—';
            const homeTeamId = data.home_team_id || '';
            const awayTeamId = data.away_team_id || '';
            const homeLogo = homeTeamId ? `https://sports.bzzoiro.com/img/team/${homeTeamId}/` : '';
            const awayLogo = awayTeamId ? `https://sports.bzzoiro.com/img/team/${awayTeamId}/` : '';

            return `<div class="cell-container-dual-row" style="display:flex;flex-direction:column;align-items:flex-start;width:100%;">
            <div class="cell-row team-home" style="display:flex;justify-content:flex-start;align-items:center;width:100%;">
                ${homeLogo ? `<img src="${homeLogo}" class="team-logo" alt="${homeTeam}" onerror="this.style.display='none'">` : ''}
                <span>${homeTeam}</span>
            </div>
            <div class="cell-row team-away" style="display:flex;justify-content:flex-start;align-items:center;width:100%;">
                ${awayLogo ? `<img src="${awayLogo}" class="team-logo" alt="${awayTeam}" onerror="this.style.display='none'">` : ''}
                <span>${awayTeam}</span>
            </div>
        </div>`;
        }
    },
    {
        headerName: 'HT',
        field: 'ht_score',
        width: 50,
        pinned: null,
        minWidth: 50,
        maxWidth: 50,
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value;
            if (!val) {
                return `<div class="cell-container-dual-row">
                <div class="cell-row stat-empty">—</div>
                <div class="cell-row stat-empty">—</div>
            </div>`;
            }
            const parts = String(val).split('-');
            return `<div class="cell-container-dual-row">
            <div class="cell-row ht-home">${parts[0] || '0'}</div>
            <div class="cell-row ht-away">${parts[1] || '0'}</div>
        </div>`;
        }
    },
    {
        headerName: 'Score',
        field: 'score',
        width: 50,
        pinned: null,
        minWidth: 50,
        maxWidth: 50,
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value;
            if (!val) {
                return `<div class="cell-container-dual-row">
        <div class="cell-row stat-empty">—</div>
        <div class="cell-row stat-empty">—</div>
    </div>`;
            }
            const parts = String(val).split('-');
            const homeScore = parseInt(parts[0]) || 0;
            const awayScore = parseInt(parts[1]) || 0;
            const isUpdated = params.data && params.data._updated === true;

            let homeBold = '';
            let awayBold = '';
            if (homeScore > awayScore) {
                homeBold = 'bold';
            } else if (awayScore > homeScore) {
                awayBold = 'bold';
            }

            return `<div class="cell-container-dual-row">
    <div class="cell-row score-home ${homeBold} ${isUpdated ? 'value-updated' : ''}">${homeScore}</div>
    <div class="cell-row score-away ${awayBold} ${isUpdated ? 'value-updated' : ''}">${awayScore}</div>
</div>`;
        }
    },
    {
        headerName: 'Momentum',
        field: 'momentum',
        width: 170,
        minWidth: 170,
        hide: false,
        maxWidth: 170,
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }

            const momentumData = params.value;

            if (!momentumData || !Array.isArray(momentumData) || momentumData.length === 0) {
                return `<div class="cell-container-dual-row">
                <div class="cell-row stat-empty" style="text-align:center;width:100%;">—</div>
                <div class="cell-row stat-empty" style="text-align:center;width:100%;">—</div>
            </div>`;
            }

            let maxVal = 0;
            let latestValue = 0;
            let latestMinute = 0;

            momentumData.forEach(item => {
                const absVal = Math.abs(item.v);
                if (absVal > maxVal) maxVal = absVal;
                if (item.m > latestMinute) {
                    latestMinute = item.m;
                    latestValue = item.v;
                }
            });
            maxVal = Math.max(maxVal, 20);

            const match = params.data;
            const currentMinute = Math.min(90, Math.floor(parseInt(match?.timer) || latestMinute || 0));

            // ALWAYS USE FULL 0-90 MINUTES
            const totalMinutes = 90;

            const width = 100;
            const height = 40;
            const padding = 2;
            const chartWidth = width - (padding * 2);
            const chartHeight = height - (padding * 2);

            let points = [];

            // Build points for FULL 0-90 minutes
            for (let m = 0; m <= totalMinutes; m++) {
                let value = 0;
                let hasData = false;

                // Check if we have data for this minute
                const items = momentumData.filter(item => Math.floor(item.m) === m);
                if (items.length > 0) {
                    const sum = items.reduce((a, b) => a + b.v, 0);
                    value = sum / items.length;
                    hasData = true;
                } else {
                    // Try interpolation from surrounding data
                    const prev = momentumData.filter(item => Math.floor(item.m) < m);
                    const next = momentumData.filter(item => Math.floor(item.m) > m);
                    if (prev.length > 0 && next.length > 0) {
                        const prevVal = prev[prev.length - 1].v;
                        const nextVal = next[0].v;
                        const prevMin = Math.floor(prev[prev.length - 1].m);
                        const nextMin = Math.floor(next[0].m);
                        if (nextMin > prevMin) {
                            const ratio = (m - prevMin) / (nextMin - prevMin);
                            value = prevVal + (nextVal - prevVal) * ratio;
                            hasData = true;
                        }
                    } else if (prev.length > 0) {
                        value = prev[prev.length - 1].v;
                        hasData = true;
                    } else if (next.length > 0) {
                        value = next[0].v;
                        hasData = true;
                    }
                }

                // Only show data up to current minute, future is extrapolated (dimmed)
                const x = padding + (m / totalMinutes) * chartWidth;
                const y = (height / 2) - (value / maxVal) * (chartHeight / 2);
                points.push({ x, y, value, hasData });
            }

            const centerY = height / 2;

            // Build segments with colors - BLUE for positive, RED for negative
            let segments = [];
            for (let i = 0; i < points.length - 1; i++) {
                const p1 = points[i];
                const p2 = points[i + 1];

                // Only show line up to current minute, future is dimmed
                const isPast = (i / points.length) * 90 <= currentMinute;
                const avgValue = (p1.value + p2.value) / 2;
                const color = avgValue >= 0 ? '#1a73e8' : '#ea4335';

                segments.push({
                    x1: p1.x,
                    y1: p1.y,
                    x2: p2.x,
                    y2: p2.y,
                    color: color,
                    opacity: isPast ? 1 : 0.2
                });
            }

            // Build area path (only up to current minute)
            let areaPath = '';
            const lastIndex = Math.min(points.length - 1, Math.floor((currentMinute / 90) * points.length));

            points.forEach((p, i) => {
                if (i === 0) {
                    areaPath += `M ${p.x} ${centerY} L ${p.x} ${p.y}`;
                } else if (i <= lastIndex) {
                    areaPath += ` L ${p.x} ${p.y}`;
                }
            });
            if (lastIndex > 0) {
                areaPath += ` L ${points[lastIndex].x} ${centerY} Z`;
            }

            // Area color based on latest value
            const areaColor = latestValue >= 0 ? 'rgba(26, 115, 232, 0.15)' : 'rgba(234, 67, 53, 0.15)';

            // Calculate marker position
            const markerX = padding + (currentMinute / totalMinutes) * chartWidth;

            // Build segments HTML with opacity for future
            let segmentsHtml = segments.map(seg => {
                return `<line x1="${seg.x1}" y1="${seg.y1}" x2="${seg.x2}" y2="${seg.y2}" stroke="${seg.color}" stroke-width="0.6" stroke-linecap="round" opacity="${seg.opacity}" />`;
            }).join('');

            // Determine if latest value is positive or negative
            const isPositive = latestValue >= 0;

            return `<div class="momentum-sparkline">
            <svg width="100%" height="45" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">
                <!-- Area fill -->
                <path d="${areaPath}" fill="${areaColor}" />
                <!-- Colored segments -->
                ${segmentsHtml}
                <!-- Center line -->
                <line x1="${padding}" y1="${centerY}" x2="${width - padding}" y2="${centerY}" stroke="#34a853" stroke-width="0.5" stroke-dasharray="2,2" />
                <!-- End dot -->
                ${points.length > 0 && latestMinute > 0 ? `<circle cx="${points[Math.min(points.length - 1, Math.floor((currentMinute / 90) * points.length))].x}" cy="${points[Math.min(points.length - 1, Math.floor((currentMinute / 90) * points.length))].y}" r="2.5" fill="${isPositive ? '#1a73e8' : '#ea4335'}" />` : ''}
                <!-- Current value label -->
                <text x="${width - 10}" y="10" font-size="8" fill="${isPositive ? '#1a73e8' : '#ea4335'}" font-weight="bold" text-anchor="end">${latestValue > 0 ? '+' : ''}${latestValue}</text>
                <!-- MOVING MARKER -->
                <line x1="${markerX}" y1="${padding}" x2="${markerX}" y2="${height - padding}" stroke="#000000" stroke-width="1" stroke-dasharray="2,2" opacity="0.5" />
                <text x="${markerX}" y="${padding + 2}" font-size="6" fill="#5f6368" font-weight="bold" text-anchor="middle">${currentMinute}'</text>
            </svg>
        </div>`;
        }
    },
    {
        headerName: 'xG',
        field: 'xg',
        width: 50,
        maxWidth: 100,
        minWidth: 45,
        hide: false,
        headerTooltip: 'Expected Goals',
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value;
            // ✅ Check if xG data exists
            if (!val || val.home === null || val.home === undefined || val.away === null || val.away === undefined) {
                return `<div class="cell-container-dual-row">
                <div class="cell-row stat-empty">—</div>
                <div class="cell-row stat-empty">—</div>
            </div>`;
            }
            const homeVal = val.home || 0;
            const awayVal = val.away || 0;
            const isUpdated = params.data && params.data._xgUpdated === true;
            return `<div class="cell-container-dual-row">
            <div class="cell-row ${homeVal > awayVal ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${Number(homeVal).toFixed(2)}</div>
            <div class="cell-row ${awayVal > homeVal ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${Number(awayVal).toFixed(2)}</div>
        </div>`;
        }
    },
    {
        headerName: 'TS',
        field: 'shots',
        width: 50,
        maxWidth: 100,
        minWidth: 45,
        hide: false,
        headerTooltip: 'Total Shots',
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value;
            if (!val || val.home === null || val.home === undefined || val.away === null || val.away === undefined) {
                return `<div class="cell-container-dual-row">
                <div class="cell-row stat-empty">—</div>
                <div class="cell-row stat-empty">—</div>
            </div>`;
            }
            const homeVal = val.home || 0;
            const awayVal = val.away || 0;
            const isUpdated = params.data && params.data._shotsUpdated === true;
            return `<div class="cell-container-dual-row">
            <div class="cell-row ${homeVal > awayVal ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${homeVal}</div>
            <div class="cell-row ${awayVal > homeVal ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${awayVal}</div>
        </div>`;
        }
    },
    {
        headerName: 'SoT',
        field: 'shots_on_target',
        width: 50,
        maxWidth: 100,
        minWidth: 45,
        hide: false,
        headerTooltip: 'Shots on Target',
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value;
            // ✅ Check if SOT data exists
            if (!val || val.home === null || val.home === undefined || val.away === null || val.away === undefined) {
                return `<div class="cell-container-dual-row">
                <div class="cell-row stat-empty">—</div>
                <div class="cell-row stat-empty">—</div>
            </div>`;
            }
            const homeVal = val.home || 0;
            const awayVal = val.away || 0;
            const isUpdated = params.data && params.data._sotUpdated === true;
            return `<div class="cell-container-dual-row">
            <div class="cell-row ${homeVal > awayVal ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${homeVal}</div>
            <div class="cell-row ${awayVal > homeVal ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${awayVal}</div>
        </div>`;
        }
    },
    {
        headerName: 'Att',
        field: 'attacks',
        width: 50,
        maxWidth: 100,
        minWidth: 45,
        hide: false,
        headerTooltip: 'Attacks',
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value;
            if (!val || val.home === null || val.home === undefined || val.away === null || val.away === undefined) {
                return `<div class="cell-container-dual-row">
                <div class="cell-row stat-empty">—</div>
                <div class="cell-row stat-empty">—</div>
            </div>`;
            }
            const homeVal = val.home || 0;
            const awayVal = val.away || 0;
            const isUpdated = params.data && params.data._attacksUpdated === true;
            return `<div class="cell-container-dual-row">
            <div class="cell-row ${homeVal > awayVal ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${homeVal}</div>
            <div class="cell-row ${awayVal > homeVal ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${awayVal}</div>
        </div>`;
        }
    },
    {
        headerName: 'DA',
        field: 'dangerous_attacks',
        width: 50,
        maxWidth: 100,
        minWidth: 45,
        hide: false,
        headerTooltip: 'Dangerous Attacks',
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value;
            if (!val || val.home === null || val.home === undefined || val.away === null || val.away === undefined) {
                return `<div class="cell-container-dual-row">
                <div class="cell-row stat-empty">—</div>
                <div class="cell-row stat-empty">—</div>
            </div>`;
            }
            const homeVal = val.home || 0;
            const awayVal = val.away || 0;
            const isUpdated = params.data && params.data._dangerousAttacksUpdated === true;
            return `<div class="cell-container-dual-row">
            <div class="cell-row ${homeVal > awayVal ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${homeVal}</div>
            <div class="cell-row ${awayVal > homeVal ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${awayVal}</div>
        </div>`;
        }
    },
    {
        headerName: 'Cor',
        field: 'corners',
        width: 50,
        maxWidth: 100,
        minWidth: 45,
        hide: false,
        headerTooltip: 'Corners',
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value;
            if (!val || val.home === null || val.home === undefined || val.away === null || val.away === undefined) {
                return `<div class="cell-container-dual-row">
            <div class="cell-row stat-empty">—</div>
            <div class="cell-row stat-empty">—</div>
        </div>`;
            }
            const homeVal = val.home || 0;
            const awayVal = val.away || 0;
            const isUpdated = params.data && params.data._cornersUpdated === true;
            return `<div class="cell-container-dual-row">
        <div class="cell-row ${homeVal > awayVal ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${homeVal}</div>
        <div class="cell-row ${awayVal > homeVal ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${awayVal}</div>
    </div>`;
        }
    },
    {
        headerName: 'FrK',
        field: 'free_kicks',
        width: 50,
        maxWidth: 100,
        minWidth: 45,
        hide: false,
        headerTooltip: 'Free Kicks',
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value;
            if (!val || val.home === null || val.home === undefined || val.away === null || val.away === undefined) {
                return `<div class="cell-container-dual-row">
                <div class="cell-row stat-empty">—</div>
                <div class="cell-row stat-empty">—</div>
            </div>`;
            }
            const homeVal = val.home || 0;
            const awayVal = val.away || 0;
            const isUpdated = params.data && params.data._freeKicksUpdated === true;
            const isHomeLeading = homeVal > awayVal;
            const isAwayLeading = awayVal > homeVal;
            return `<div class="cell-container-dual-row">
            <div class="cell-row ${isHomeLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${homeVal}</div>
            <div class="cell-row ${isAwayLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${awayVal}</div>
        </div>`;
        }
    },
    // ✅ THROW-INS
    {
        headerName: 'TI',
        field: 'throw_ins',
        width: 50,
        maxWidth: 100,
        minWidth: 45,
        maxWidth: 100,
        headerTooltip: 'Throw-ins',
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value;
            if (!val || val.home === null || val.home === undefined || val.away === null || val.away === undefined) {
                return `<div class="cell-container-dual-row">
                <div class="cell-row stat-empty">—</div>
                <div class="cell-row stat-empty">—</div>
            </div>`;
            }
            const homeVal = val.home || 0;
            const awayVal = val.away || 0;
            const isUpdated = params.data && params.data._throwInsUpdated === true;
            const isHomeLeading = homeVal > awayVal;
            const isAwayLeading = awayVal > homeVal;
            return `<div class="cell-container-dual-row">
            <div class="cell-row ${isHomeLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${homeVal}</div>
            <div class="cell-row ${isAwayLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${awayVal}</div>
        </div>`;
        }
    },
    // ✅ GOAL KICKS
    {
        headerName: 'GKi',
        field: 'goal_kicks',
        width: 50,
        maxWidth: 100,
        minWidth: 45,
        hide: false,
        headerTooltip: 'Goal Kicks',
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value;
            if (!val || val.home === null || val.home === undefined || val.away === null || val.away === undefined) {
                return `<div class="cell-container-dual-row">
                <div class="cell-row stat-empty">—</div>
                <div class="cell-row stat-empty">—</div>
            </div>`;
            }
            const homeVal = val.home || 0;
            const awayVal = val.away || 0;
            const isUpdated = params.data && params.data._goalKicksUpdated === true;
            const isHomeLeading = homeVal > awayVal;
            const isAwayLeading = awayVal > homeVal;
            return `<div class="cell-container-dual-row">
            <div class="cell-row ${isHomeLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${homeVal}</div>
            <div class="cell-row ${isAwayLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${awayVal}</div>
        </div>`;
        }
    },
    {
        headerName: 'Pos',
        field: 'possession',
        width: 50,
        maxWidth: 100,
        minWidth: 45,
        hide: false,
        headerTooltip: 'Possessions',
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value;

            // ✅ Check if possession data exists
            if (!val || val.home === null || val.home === undefined || val.away === null || val.away === undefined) {
                return `<div class="cell-container-dual-row">
                <div class="cell-row stat-empty">—</div>
                <div class="cell-row stat-empty">—</div>
            </div>`;
            }

            const homeVal = val.home || 0;
            const awayVal = val.away || 0;
            const isUpdated = params.data && params.data._possessionUpdated === true;

            const isHomeLeading = homeVal > awayVal;
            const isAwayLeading = awayVal > homeVal;

            return `<div class="cell-container-dual-row">
            <div class="cell-row ${isHomeLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${homeVal}%</div>
            <div class="cell-row ${isAwayLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${awayVal}%</div>
        </div>`;
        }
    },
    {
        headerName: 'Pas',
        field: 'passes',
        width: 50,
        maxWidth: 100,
        minWidth: 45,
        hide: false,
        headerTooltip: 'Total Passes',
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value;
            if (!val || val.home === null || val.home === undefined || val.away === null || val.away === undefined) {
                return `<div class="cell-container-dual-row">
                <div class="cell-row stat-empty">—</div>
                <div class="cell-row stat-empty">—</div>
            </div>`;
            }
            const homeVal = val.home || 0;
            const awayVal = val.away || 0;
            const isUpdated = params.data && params.data._passesUpdated === true;
            const isHomeLeading = homeVal > awayVal;
            const isAwayLeading = awayVal > homeVal;
            return `<div class="cell-container-dual-row">
            <div class="cell-row ${isHomeLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${homeVal}</div>
            <div class="cell-row ${isAwayLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${awayVal}</div>
        </div>`;
        }
    },
    // ✅ ACCURATE PASSES
    {
        headerName: 'AP',
        field: 'accurate_passes',
        width: 50,
        maxWidth: 100,
        minWidth: 45,
        hide: false,
        headerTooltip: 'Accurate Passes',
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value;
            if (!val || val.home === null || val.home === undefined || val.away === null || val.away === undefined) {
                return `<div class="cell-container-dual-row">
                <div class="cell-row stat-empty">—</div>
                <div class="cell-row stat-empty">—</div>
            </div>`;
            }
            const homeVal = val.home || 0;
            const awayVal = val.away || 0;
            const isUpdated = params.data && params.data._accuratePassesUpdated === true;
            const isHomeLeading = homeVal > awayVal;
            const isAwayLeading = awayVal > homeVal;
            return `<div class="cell-container-dual-row">
            <div class="cell-row ${isHomeLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${homeVal}</div>
            <div class="cell-row ${isAwayLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${awayVal}</div>
        </div>`;
        }
    },
    // ✅ PASS ACCURACY (percentage)
    {
        headerName: 'PA%',
        field: 'pass_accuracy',
        width: 50,
        maxWidth: 100,
        minWidth: 45,
        hide: false,
        headerTooltip: 'Passing Accuracy',
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value;
            if (!val || val.home === null || val.home === undefined || val.away === null || val.away === undefined) {
                return `<div class="cell-container-dual-row">
                <div class="cell-row stat-empty">—</div>
                <div class="cell-row stat-empty">—</div>
            </div>`;
            }
            const homeVal = val.home || 0;
            const awayVal = val.away || 0;
            const isUpdated = params.data && params.data._passAccuracyUpdated === true;
            const isHomeLeading = homeVal > awayVal;
            const isAwayLeading = awayVal > homeVal;
            return `<div class="cell-container-dual-row">
            <div class="cell-row ${isHomeLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${homeVal}%</div>
            <div class="cell-row ${isAwayLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${awayVal}%</div>
        </div>`;
        }
    },
    {
        headerName: 'TTk',
        field: 'total_tackles',
        width: 50,
        maxWidth: 100,
        minWidth: 45,
        hide: false,
        headerTooltip: 'Total Tackles',
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value;
            if (!val || val.home === null || val.home === undefined || val.away === null || val.away === undefined) {
                return `<div class="cell-container-dual-row">
                <div class="cell-row stat-empty">—</div>
                <div class="cell-row stat-empty">—</div>
            </div>`;
            }
            const homeVal = val.home || 0;
            const awayVal = val.away || 0;
            const isUpdated = params.data && params.data._totalTacklesUpdated === true;
            const isHomeLeading = homeVal > awayVal;
            const isAwayLeading = awayVal > homeVal;
            return `<div class="cell-container-dual-row">
            <div class="cell-row ${isHomeLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${homeVal}</div>
            <div class="cell-row ${isAwayLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${awayVal}</div>
        </div>`;
        }
    },
    // ✅ TACKLES WON
    {
        headerName: 'TW',
        field: 'tackles_won',
        width: 50,
        maxWidth: 100,
        minWidth: 45,
        hide: false,
        headerTooltip: 'Tackles Won',
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value;
            if (!val || val.home === null || val.home === undefined || val.away === null || val.away === undefined) {
                return `<div class="cell-container-dual-row">
                <div class="cell-row stat-empty">—</div>
                <div class="cell-row stat-empty">—</div>
            </div>`;
            }
            const homeVal = val.home || 0;
            const awayVal = val.away || 0;
            const isUpdated = params.data && params.data._tacklesWonUpdated === true;
            const isHomeLeading = homeVal > awayVal;
            const isAwayLeading = awayVal > homeVal;
            return `<div class="cell-container-dual-row">
            <div class="cell-row ${isHomeLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${homeVal}%</div>
            <div class="cell-row ${isAwayLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${awayVal}%</div>
        </div>`;
        }
    },
    // ✅ INTERCEPTIONS
    {
        headerName: 'Int',
        field: 'interceptions',
        width: 50,
        maxWidth: 100,
        minWidth: 45,
        hide: false,
        headerTooltip: 'Interceptions',
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value;
            if (!val || val.home === null || val.home === undefined || val.away === null || val.away === undefined) {
                return `<div class="cell-container-dual-row">
                <div class="cell-row stat-empty">—</div>
                <div class="cell-row stat-empty">—</div>
            </div>`;
            }
            const homeVal = val.home || 0;
            const awayVal = val.away || 0;
            const isUpdated = params.data && params.data._interceptionsUpdated === true;
            const isHomeLeading = homeVal > awayVal;
            const isAwayLeading = awayVal > homeVal;
            return `<div class="cell-container-dual-row">
            <div class="cell-row ${isHomeLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${homeVal}</div>
            <div class="cell-row ${isAwayLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${awayVal}</div>
        </div>`;
        }
    },
    // ✅ CLEARANCES
    {
        headerName: 'Clr',
        field: 'clearances',
        width: 50,
        maxWidth: 100,
        minWidth: 45,
        hide: false,
        headerTooltip: 'Clearances',
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value;
            if (!val || val.home === null || val.home === undefined || val.away === null || val.away === undefined) {
                return `<div class="cell-container-dual-row">
                <div class="cell-row stat-empty">—</div>
                <div class="cell-row stat-empty">—</div>
            </div>`;
            }
            const homeVal = val.home || 0;
            const awayVal = val.away || 0;
            const isUpdated = params.data && params.data._clearancesUpdated === true;
            const isHomeLeading = homeVal > awayVal;
            const isAwayLeading = awayVal > homeVal;
            return `<div class="cell-container-dual-row">
            <div class="cell-row ${isHomeLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${homeVal}</div>
            <div class="cell-row ${isAwayLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${awayVal}</div>
        </div>`;
        }
    },
    {
        headerName: 'BSh',
        field: 'blocked_shots',
        width: 50,
        maxWidth: 100,
        minWidth: 45,
        hide: false,
        headerTooltip: 'Blocked Shots',
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value;
            if (!val || val.home === null || val.home === undefined || val.away === null || val.away === undefined) {
                return `<div class="cell-container-dual-row">
                <div class="cell-row stat-empty">—</div>
                <div class="cell-row stat-empty">—</div>
            </div>`;
            }
            const homeVal = val.home || 0;
            const awayVal = val.away || 0;
            const isUpdated = params.data && params.data._blockedShotsUpdated === true;
            return `<div class="cell-container-dual-row">
            <div class="cell-row ${homeVal > awayVal ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${homeVal}</div>
            <div class="cell-row ${awayVal > homeVal ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${awayVal}</div>
        </div>`;
        }
    },
    // ✅ DUELS
    {
        headerName: 'Duels',
        field: 'duels',
        width: 50,
        maxWidth: 100,
        minWidth: 45,
        hide: false,
        headerTooltip: 'Total Duels',
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value;
            if (!val || val.home === null || val.home === undefined || val.away === null || val.away === undefined) {
                return `<div class="cell-container-dual-row">
                <div class="cell-row stat-empty">—</div>
                <div class="cell-row stat-empty">—</div>
            </div>`;
            }
            const homeVal = val.home || 0;
            const awayVal = val.away || 0;
            const isUpdated = params.data && params.data._duelsUpdated === true;
            const isHomeLeading = homeVal > awayVal;
            const isAwayLeading = awayVal > homeVal;
            return `<div class="cell-container-dual-row">
            <div class="cell-row ${isHomeLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${homeVal}%</div>
            <div class="cell-row ${isAwayLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${awayVal}%</div>
        </div>`;
        }
    },
    // ✅ AERIAL DUELS
    {
        headerName: 'ADuels',
        field: 'aerial_duels',
        width: 50,
        maxWidth: 100,
        minWidth: 45,
        hide: false,
        headerTooltip: 'Aerial Duels',
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value;
            if (!val || val.home === null || val.home === undefined || val.away === null || val.away === undefined) {
                return `<div class="cell-container-dual-row">
                <div class="cell-row stat-empty">—</div>
                <div class="cell-row stat-empty">—</div>
            </div>`;
            }
            const homeVal = val.home || 0;
            const awayVal = val.away || 0;
            const isUpdated = params.data && params.data._aerialDuelsUpdated === true;
            const isHomeLeading = homeVal > awayVal;
            const isAwayLeading = awayVal > homeVal;
            return `<div class="cell-container-dual-row">
            <div class="cell-row ${isHomeLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${homeVal}</div>
            <div class="cell-row ${isAwayLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${awayVal}</div>
        </div>`;
        }
    },
    // ✅ GK SAVES
    {
        headerName: 'GkS',
        field: 'gk_saves',
        width: 50,
        maxWidth: 100,
        minWidth: 45,
        hide: false,
        headerTooltip: 'Goalkeeper Saves',
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value;
            if (!val || val.home === null || val.home === undefined || val.away === null || val.away === undefined) {
                return `<div class="cell-container-dual-row">
                <div class="cell-row stat-empty">—</div>
                <div class="cell-row stat-empty">—</div>
            </div>`;
            }
            const homeVal = val.home || 0;
            const awayVal = val.away || 0;
            const isUpdated = params.data && params.data._gkSavesUpdated === true;
            const isHomeLeading = homeVal > awayVal;
            const isAwayLeading = awayVal > homeVal;
            return `<div class="cell-container-dual-row">
            <div class="cell-row ${isHomeLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${homeVal}</div>
            <div class="cell-row ${isAwayLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${awayVal}</div>
        </div>`;
        }
    },
    // ✅ BIG SAVES
    {
        headerName: 'BigS',
        field: 'big_saves',
        width: 50,
        maxWidth: 100,
        minWidth: 45,
        hide: false,
        headerTooltip: 'Big Saves',
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value;
            if (!val || val.home === null || val.home === undefined || val.away === null || val.away === undefined) {
                return `<div class="cell-container-dual-row">
                <div class="cell-row stat-empty">—</div>
                <div class="cell-row stat-empty">—</div>
            </div>`;
            }
            const homeVal = val.home || 0;
            const awayVal = val.away || 0;
            const isUpdated = params.data && params.data._bigSavesUpdated === true;
            const isHomeLeading = homeVal > awayVal;
            const isAwayLeading = awayVal > homeVal;
            return `<div class="cell-container-dual-row">
            <div class="cell-row ${isHomeLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${homeVal}</div>
            <div class="cell-row ${isAwayLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${awayVal}</div>
        </div>`;
        }
    },
    // ✅ GOALS PREVENTED
    {
        headerName: 'GP',
        field: 'goals_prevented',
        width: 50,
        maxWidth: 100,
        minWidth: 45,
        hide: false,
        headerTooltip: 'Goals Prevented',
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value;
            if (!val || val.home === null || val.home === undefined || val.away === null || val.away === undefined) {
                return `<div class="cell-container-dual-row">
                <div class="cell-row stat-empty">—</div>
                <div class="cell-row stat-empty">—</div>
            </div>`;
            }
            const homeVal = val.home || 0;
            const awayVal = val.away || 0;
            const isUpdated = params.data && params.data._goalsPreventedUpdated === true;
            const isHomeLeading = homeVal > awayVal;
            const isAwayLeading = awayVal > homeVal;
            return `<div class="cell-container-dual-row">
            <div class="cell-row ${isHomeLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${Number(homeVal).toFixed(2)}</div>
            <div class="cell-row ${isAwayLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${Number(awayVal).toFixed(2)}</div>
        </div>`;
        }
    },
    // ✅ FOULS
    {
        headerName: 'Fouls',
        field: 'fouls',
        width: 50,
        maxWidth: 100,
        minWidth: 45,
        hide: false,
        headerTooltip: 'Fouls',
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value;
            if (!val || val.home === null || val.home === undefined || val.away === null || val.away === undefined) {
                return `<div class="cell-container-dual-row">
                <div class="cell-row stat-empty">—</div>
                <div class="cell-row stat-empty">—</div>
            </div>`;
            }
            const homeVal = val.home || 0;
            const awayVal = val.away || 0;
            const isUpdated = params.data && params.data._foulsUpdated === true;
            const isHomeLeading = homeVal > awayVal;
            const isAwayLeading = awayVal > homeVal;
            return `<div class="cell-container-dual-row">
            <div class="cell-row ${isHomeLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${homeVal}</div>
            <div class="cell-row ${isAwayLeading ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${awayVal}</div>
        </div>`;
        }
    },
    {
        headerName: 'YelC',
        field: 'yellow_cards',
        width: 50,
        maxWidth: 100,
        minWidth: 45,
        hide: false,
        headerTooltip: 'Yellow Cards',
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value;
            if (!val || val.home === null || val.home === undefined || val.away === null || val.away === undefined) {
                return `<div class="cell-container-dual-row">
            <div class="cell-row stat-empty">—</div>
            <div class="cell-row stat-empty">—</div>
        </div>`;
            }
            const homeVal = val.home || 0;
            const awayVal = val.away || 0;
            const isUpdated = params.data && params.data._ycUpdated === true;
            return `<div class="cell-container-dual-row">
        <div class="cell-row ${homeVal > awayVal ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${homeVal}</div>
        <div class="cell-row ${awayVal > homeVal ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${awayVal}</div>
    </div>`;
        }
    },
    {
        headerName: 'RedC',
        field: 'red_cards',
        width: 50,
        maxWidth: 100,
        minWidth: 45,
        hide: false,
        headerTooltip: 'Red Cards',
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }
            const val = params.value;
            if (!val || val.home === null || val.home === undefined || val.away === null || val.away === undefined) {
                return `<div class="cell-container-dual-row">
            <div class="cell-row stat-empty">—</div>
            <div class="cell-row stat-empty">—</div>
        </div>`;
            }
            const homeVal = val.home || 0;
            const awayVal = val.away || 0;
            const isUpdated = params.data && params.data._rcUpdated === true;
            return `<div class="cell-container-dual-row">
        <div class="cell-row ${homeVal > 0 ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${homeVal}</div>
        <div class="cell-row ${awayVal > 0 ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${awayVal}</div>
    </div>`;
        }
    },
    {
        headerName: 'Subs',
        field: 'substitutions',
        width: 50,
        maxWidth: 100,
        minWidth: 45,
        hide: false,
        headerTooltip: 'Substitution',
        cellRenderer: params => {
            if (params.data && params.data.isGroupHeader) {
                return `<div class="league-group-spacer"></div>`;
            }

            const val = params.value;

            // If val is null, undefined, or not an object, show —
            if (val === null || val === undefined || typeof val !== 'object') {
                return `<div class="cell-container-dual-row">
                <div class="cell-row stat-empty">—</div>
                <div class="cell-row stat-empty">—</div>
            </div>`;
            }

            // Get values - use null if not present
            const homeVal = (val.home !== undefined && val.home !== null) ? val.home : null;
            const awayVal = (val.away !== undefined && val.away !== null) ? val.away : null;

            // If both are null, show —
            if (homeVal === null && awayVal === null) {
                return `<div class="cell-container-dual-row">
                <div class="cell-row stat-empty">—</div>
                <div class="cell-row stat-empty">—</div>
            </div>`;
            }

            const isUpdated = params.data && params.data._subsUpdated === true;

            // Display values (0 is valid!)
            return `<div class="cell-container-dual-row">
            <div class="cell-row ${(homeVal !== null && homeVal > (awayVal || 0)) ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${homeVal !== null ? homeVal : '—'}</div>
            <div class="cell-row ${(awayVal !== null && awayVal > (homeVal || 0)) ? 'stat-lead' : ''} ${isUpdated ? 'value-updated' : ''}">${awayVal !== null ? awayVal : '—'}</div>
        </div>`;
        }
    }
];

// ===================== GET COUNTRY FLAG =====================
function getCountryFlag(country) {
    const flagUrls = {
        'England': 'https://media.api-sports.io/flags/gb-eng.svg',
        'Spain': 'https://media.api-sports.io/flags/es.svg',
        'Germany': 'https://media.api-sports.io/flags/de.svg',
        'Italy': 'https://media.api-sports.io/flags/it.svg',
        'France': 'https://media.api-sports.io/flags/fr.svg',
        'Portugal': 'https://media.api-sports.io/flags/pt.svg',
        'Netherlands': 'https://media.api-sports.io/flags/nl.svg',
        'Brazil': 'https://media.api-sports.io/flags/br.svg',
        'Argentina': 'https://media.api-sports.io/flags/ar.svg',
        'Mexico': 'https://media.api-sports.io/flags/mx.svg',
        'USA': 'https://media.api-sports.io/flags/us.svg',
        'Norway': 'https://media.api-sports.io/flags/no.svg',
        'Sweden': 'https://media.api-sports.io/flags/se.svg',
        'Uruguay': 'https://media.api-sports.io/flags/uy.svg',
        'Ecuador': 'https://media.api-sports.io/flags/ec.svg',
        'Peru': 'https://media.api-sports.io/flags/pe.svg',
        'Bolivia': 'https://media.api-sports.io/flags/bo.svg',
        'Colombia': 'https://media.api-sports.io/flags/co.svg',
        'Chile': 'https://media.api-sports.io/flags/cl.svg',
        'Paraguay': 'https://media.api-sports.io/flags/py.svg',
        'Russia': 'https://media.api-sports.io/flags/ru.svg',
        'Turkey': 'https://media.api-sports.io/flags/tr.svg',
        'Greece': 'https://media.api-sports.io/flags/gr.svg',
        'Austria': 'https://media.api-sports.io/flags/at.svg',
        'Belgium': 'https://media.api-sports.io/flags/be.svg',
        'Denmark': 'https://media.api-sports.io/flags/dk.svg',
        'Switzerland': 'https://media.api-sports.io/flags/ch.svg',
        'Australia': 'https://media.api-sports.io/flags/au.svg',
        'South Korea': 'https://media.api-sports.io/flags/kr.svg',
        'Japan': 'https://media.api-sports.io/flags/jp.svg',
        'China': 'https://media.api-sports.io/flags/cn.svg',
        'India': 'https://media.api-sports.io/flags/in.svg',
        'Nigeria': 'https://media.api-sports.io/flags/ng.svg',
        'South Africa': 'https://media.api-sports.io/flags/za.svg',
        'Egypt': 'https://media.api-sports.io/flags/eg.svg',
        'Morocco': 'https://media.api-sports.io/flags/ma.svg',
        'Senegal': 'https://media.api-sports.io/flags/sn.svg',
        'Ghana': 'https://media.api-sports.io/flags/gh.svg',
        'Cameroon': 'https://media.api-sports.io/flags/cm.svg',
        'Ivory Coast': 'https://media.api-sports.io/flags/ci.svg',
        'Croatia': 'https://media.api-sports.io/flags/hr.svg',
        'Poland': 'https://media.api-sports.io/flags/pl.svg',
        'Ukraine': 'https://media.api-sports.io/flags/ua.svg',
        'Scotland': 'https://media.api-sports.io/flags/gb-sct.svg',
        'Wales': 'https://media.api-sports.io/flags/gb-wls.svg',
        'Northern Ireland': 'https://media.api-sports.io/flags/gb-nir.svg',
        'Ireland': 'https://media.api-sports.io/flags/ie.svg',
        'Bulgaria': 'https://media.api-sports.io/flags/bg.svg',
        'Romania': 'https://media.api-sports.io/flags/ro.svg',
        'Finland': 'https://media.api-sports.io/flags/fi.svg',
        'United States': 'https://media.api-sports.io/flags/us.svg',
        'International': '🌍',
    };
    return flagUrls[country] || '🌍';
}

// Map country codes to full country names
function getCountryFullName(countryCode) {
    const countryMap = {
        'AFG': 'Afghanistan',
        'ALB': 'Albania',
        'DZA': 'Algeria',
        'AND': 'Andorra',
        'AGO': 'Angola',
        'ATG': 'Antigua and Barbuda',
        'ARG': 'Argentina',
        'ARM': 'Armenia',
        'AUS': 'Australia',
        'AUT': 'Austria',
        'AZE': 'Azerbaijan',
        'BHS': 'Bahamas',
        'BHR': 'Bahrain',
        'BGD': 'Bangladesh',
        'BRB': 'Barbados',
        'BLR': 'Belarus',
        'BEL': 'Belgium',
        'BLZ': 'Belize',
        'BEN': 'Benin',
        'BTN': 'Bhutan',
        'BOL': 'Bolivia',
        'BIH': 'Bosnia and Herzegovina',
        'BWA': 'Botswana',
        'BRA': 'Brazil',
        'BRN': 'Brunei',
        'BGR': 'Bulgaria',
        'BFA': 'Burkina Faso',
        'BDI': 'Burundi',
        'CPV': 'Cabo Verde',
        'KHM': 'Cambodia',
        'CMR': 'Cameroon',
        'CAN': 'Canada',
        'CAF': 'Central African Republic',
        'TCD': 'Chad',
        'CHL': 'Chile',
        'CHN': 'China',
        'COL': 'Colombia',
        'COM': 'Comoros',
        'COD': 'Congo (DRC)',
        'COG': 'Congo',
        'CRI': 'Costa Rica',
        'CIV': 'Côte d\'Ivoire',
        'HRV': 'Croatia',
        'CUB': 'Cuba',
        'CYP': 'Cyprus',
        'CZE': 'Czech Republic',
        'DNK': 'Denmark',
        'DJI': 'Djibouti',
        'DMA': 'Dominica',
        'DOM': 'Dominican Republic',
        'ECU': 'Ecuador',
        'EGY': 'Egypt',
        'SLV': 'El Salvador',
        'GNQ': 'Equatorial Guinea',
        'ERI': 'Eritrea',
        'EST': 'Estonia',
        'SWZ': 'Eswatini',
        'ETH': 'Ethiopia',
        'FJI': 'Fiji',
        'FIN': 'Finland',
        'FRA': 'France',
        'GAB': 'Gabon',
        'GMB': 'Gambia',
        'GEO': 'Georgia',
        'DEU': 'Germany',
        'GHA': 'Ghana',
        'GRC': 'Greece',
        'GRD': 'Grenada',
        'GTM': 'Guatemala',
        'GIN': 'Guinea',
        'GNB': 'Guinea-Bissau',
        'GUY': 'Guyana',
        'HTI': 'Haiti',
        'HND': 'Honduras',
        'HUN': 'Hungary',
        'ISL': 'Iceland',
        'IND': 'India',
        'IDN': 'Indonesia',
        'IRN': 'Iran',
        'IRQ': 'Iraq',
        'IRL': 'Ireland',
        'ISR': 'Israel',
        'ITA': 'Italy',
        'JAM': 'Jamaica',
        'JPN': 'Japan',
        'JOR': 'Jordan',
        'KAZ': 'Kazakhstan',
        'KEN': 'Kenya',
        'KIR': 'Kiribati',
        'PRK': 'North Korea',
        'KOR': 'South Korea',
        'KOS': 'Kosovo',
        'KWT': 'Kuwait',
        'KGZ': 'Kyrgyzstan',
        'LAO': 'Laos',
        'LVA': 'Latvia',
        'LBN': 'Lebanon',
        'LSO': 'Lesotho',
        'LBR': 'Liberia',
        'LBY': 'Libya',
        'LIE': 'Liechtenstein',
        'LTU': 'Lithuania',
        'LUX': 'Luxembourg',
        'MDG': 'Madagascar',
        'MWI': 'Malawi',
        'MYS': 'Malaysia',
        'MDV': 'Maldives',
        'MLI': 'Mali',
        'MLT': 'Malta',
        'MHL': 'Marshall Islands',
        'MRT': 'Mauritania',
        'MUS': 'Mauritius',
        'MEX': 'Mexico',
        'FSM': 'Micronesia',
        'MDA': 'Moldova',
        'MCO': 'Monaco',
        'MNG': 'Mongolia',
        'MNE': 'Montenegro',
        'MAR': 'Morocco',
        'MOZ': 'Mozambique',
        'MMR': 'Myanmar',
        'NAM': 'Namibia',
        'NRU': 'Nauru',
        'NPL': 'Nepal',
        'NLD': 'Netherlands',
        'NZL': 'New Zealand',
        'NIC': 'Nicaragua',
        'NER': 'Niger',
        'NGA': 'Nigeria',
        'MKD': 'North Macedonia',
        'NOR': 'Norway',
        'OMN': 'Oman',
        'PAK': 'Pakistan',
        'PLW': 'Palau',
        'PAN': 'Panama',
        'PNG': 'Papua New Guinea',
        'PRY': 'Paraguay',
        'PER': 'Peru',
        'PHL': 'Philippines',
        'POL': 'Poland',
        'PRT': 'Portugal',
        'QAT': 'Qatar',
        'ROU': 'Romania',
        'RUS': 'Russia',
        'RWA': 'Rwanda',
        'KNA': 'Saint Kitts and Nevis',
        'LCA': 'Saint Lucia',
        'VCT': 'Saint Vincent and the Grenadines',
        'WSM': 'Samoa',
        'SMR': 'San Marino',
        'STP': 'Sao Tome and Principe',
        'SAU': 'Saudi Arabia',
        'SEN': 'Senegal',
        'SRB': 'Serbia',
        'SYC': 'Seychelles',
        'SLE': 'Sierra Leone',
        'SGP': 'Singapore',
        'SVK': 'Slovakia',
        'SVN': 'Slovenia',
        'SLB': 'Solomon Islands',
        'SOM': 'Somalia',
        'ZAF': 'South Africa',
        'SSD': 'South Sudan',
        'ESP': 'Spain',
        'LKA': 'Sri Lanka',
        'SDN': 'Sudan',
        'SUR': 'Suriname',
        'SWE': 'Sweden',
        'CHE': 'Switzerland',
        'SYR': 'Syria',
        'TWN': 'Taiwan',
        'TJK': 'Tajikistan',
        'TZA': 'Tanzania',
        'THA': 'Thailand',
        'TLS': 'Timor-Leste',
        'TGO': 'Togo',
        'TON': 'Tonga',
        'TTO': 'Trinidad and Tobago',
        'TUN': 'Tunisia',
        'TUR': 'Turkey',
        'TKM': 'Turkmenistan',
        'TUV': 'Tuvalu',
        'UGA': 'Uganda',
        'UKR': 'Ukraine',
        'ARE': 'United Arab Emirates',
        'GBR': 'United Kingdom',
        'ENG': 'England',
        'SCO': 'Scotland',
        'WAL': 'Wales',
        'NIR': 'Northern Ireland',
        'USA': 'United States',
        'URY': 'Uruguay',
        'UZB': 'Uzbekistan',
        'VUT': 'Vanuatu',
        'VAT': 'Vatican City',
        'VEN': 'Venezuela',
        'VNM': 'Vietnam',
        'YEM': 'Yemen',
        'ZMB': 'Zambia',
        'ZWE': 'Zimbabwe'
    };
    return countryMap[countryCode] || countryCode;
}

// ============================================
// STATS MODAL - Column Toggles
// ============================================
function populateStatsModal() {
    const container = document.getElementById('statsColumns');
    if (!container) return;

    // Define column groups for better organization
    // EXCLUDING: timer, match, ht_score, score (these are always shown)
    const columnGroups = {
        'Attack': ['momentum', 'xg', 'shots', 'shots_on_target', 'attacks', 'dangerous_attacks'],
        'Set Pieces': ['corners', 'free_kicks', 'throw_ins', 'goal_kicks'],
        'Possession': ['possession', 'passes', 'accurate_passes', 'pass_accuracy'],
        'Defense': ['total_tackles', 'tackles_won', 'interceptions', 'clearances', 'blocked_shots', 'duels', 'aerial_duels'],
        'Goalkeeper': ['gk_saves', 'big_saves', 'goals_prevented'],
        'Discipline': ['fouls', 'yellow_cards', 'red_cards'],
        'Other': ['substitutions']
    };

    // Get all column definitions - EXCLUDE always-show columns
    const alwaysShowFields = ['timer', 'match', 'ht_score', 'score'];
    const allColumns = columnDefs.filter(col => col.field && !alwaysShowFields.includes(col.field));

    let html = '';
    let colIndex = 0;

    // Build grouped layout
    for (const [groupName, fieldNames] of Object.entries(columnGroups)) {
        html += `<div class="col-12 mb-3">`;
        html += `<h6 class="font-weight-bold text-muted mb-2" style="font-size:13px;">${groupName}</h6>`;
        html += `<div class="row">`;

        fieldNames.forEach(field => {
            const col = allColumns.find(c => c.field === field);
            if (col) {
                const isHidden = col.hide === true;
                const colId = `col-toggle-${field}`;
                html += `
                    <div class="col-6 col-md-3 col-lg-2 mb-2">
                        <div class="custom-control custom-switch">
                            <input type="checkbox" class="custom-control-input stat-toggle" 
                                   id="${colId}" data-field="${field}" 
                                   ${!isHidden ? 'checked' : ''}>
                            <label class="custom-control-label" for="${colId}" style="font-size:13px; cursor:pointer;">
                                ${col.headerName || field}
                            </label>
                        </div>
                    </div>
                `;
                colIndex++;
            }
        });

        html += `</div></div>`;
    }

    container.innerHTML = html;

    // Add event listeners to toggles
    document.querySelectorAll('.stat-toggle').forEach(toggle => {
        toggle.addEventListener('change', function () {
            const field = this.dataset.field;
            const isChecked = this.checked;

            // Find the column
            const col = columnDefs.find(c => c.field === field);
            if (col) {
                col.hide = !isChecked;
                // Apply the change to the grid
                if (gridColumnApi) {
                    gridColumnApi.setColumnVisible(field, isChecked);
                }
                console.log(`📊 Column "${field}" ${isChecked ? 'shown' : 'hidden'}`);
            }
        });
    });

    console.log('✅ Stats modal populated with column toggles');
}

// ============================================
// EXPAND/COLLAPSE ALL COLUMNS (for stats modal)
// ============================================
function showAllColumns() {
    document.querySelectorAll('.stat-toggle').forEach(toggle => {
        if (!toggle.checked) {
            toggle.checked = true;
            const field = toggle.dataset.field;
            const col = columnDefs.find(c => c.field === field);
            if (col) {
                col.hide = false;
                if (gridColumnApi) {
                    gridColumnApi.setColumnVisible(field, true);
                }
            }
        }
    });
}

function hideAllColumns() {
    document.querySelectorAll('.stat-toggle').forEach(toggle => {
        if (toggle.checked) {
            toggle.checked = false;
            const field = toggle.dataset.field;
            const col = columnDefs.find(c => c.field === field);
            if (col) {
                col.hide = true;
                if (gridColumnApi) {
                    gridColumnApi.setColumnVisible(field, false);
                }
            }
        }
    });
}

// Grid Options
const gridOptions = {
    columnDefs: columnDefs,
    rowData: [],
    pagination: false,
    rowSelection: 'null',
    suppressRowClickSelection: true,
    enableCellTextSelection: true,
    ensureDomOrder: true,
    suppressCellFocus: true,
    animateRows: true,
    enableHorizontalScroll: true,
    enableColResize: true,
    pinnedLeftCount: 0,
    rowHeight: 52,
    getRowId: params => params.data.id || Math.random().toString(36),
    enableBrowserTooltips: true,
    tooltipShowDelay: 0,
    defaultColDef: {
        sortable: false,
        filter: false,
        resizable: false,
        minWidth: 35,
        hide: false,
    },
    onGridReady: function (params) {
        gridApi = params.api;
        gridColumnApi = params.columnApi;

        // Load data from API
        fetchMatches();

        setTimeout(() => {
            gridApi.sizeColumnsToFit();
        }, 500);
    }
};

// Current date range
let currentDateFrom = null;
let currentDateTo = null;
let currentStatus = 'all';

async function fetchMatches(dateFrom, dateTo, status) {
    if (isLoading) return;
    isLoading = true;

    console.log('========================================');
    console.log('📅 FETCH MATCHES CALLED');
    console.log('📅 Date From:', dateFrom);
    console.log('📅 Date To:', dateTo);
    console.log('📅 Status:', status);
    console.log('========================================');

    const liveCount = document.getElementById('liveCount');
    if (liveCount) liveCount.textContent = '...';

    clearNoMatchesMessage();

    try {
        let url = '/api/events?';
        const params = [];

        let fromDate = dateFrom;
        let toDate = dateTo;

        if (!fromDate && !toDate) {
            const today = new Date();
            fromDate = today.toISOString().split('T')[0];
            toDate = today.toISOString().split('T')[0];
            console.log('📅 No date provided - using today:', fromDate);
        }

        if (fromDate) {
            params.push(`date_from=${fromDate}`);
            currentDateFrom = fromDate;
        }
        if (toDate) {
            params.push(`date_to=${toDate}`);
            currentDateTo = toDate;
        }
        if (status && status !== 'all') {
            params.push(`status=${status}`);
            currentStatus = status;
        }

        url += params.join('&');

        console.log('🔗 FULL URL:', url);

        const response = await fetch(url);
        const events = await response.json();

        let eventArray = [];
        if (Array.isArray(events)) {
            eventArray = events;
        } else if (events && typeof events === 'object') {
            if (events.events && Array.isArray(events.events)) {
                eventArray = events.events;
            } else if (events.results && Array.isArray(events.results)) {
                eventArray = events.results;
            } else {
                for (const key in events) {
                    if (Array.isArray(events[key])) {
                        eventArray = events[key];
                        break;
                    }
                }
            }
        }

        console.log(`📊 Found ${eventArray.length} events for ${fromDate}`);

        if (eventArray.length === 0) {
            console.warn(`⚠️ No matches found for ${fromDate}`);
            allMatchData = [];
            rowData = [];
            gridApi.setRowData([]);
            updateCounts([]);
            updateDateRangeLabel(fromDate, toDate);
            showNoMatchesMessage(fromDate);

            // Still update the date label
            const dateLabel = document.getElementById('dateRangeLabel');
            if (dateLabel) {
                const displayDate = new Date(fromDate + 'T00:00:00');
                dateLabel.textContent = displayDate.toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric'
                });
            }

            return;
        }

        const transformedData = transformApiData(eventArray);
        allMatchData = transformedData;

        populateLeagueModal();
        updateDateRangeLabel(fromDate, toDate);
        filterMatches(currentFilter);

        console.log(`✅ Loaded ${transformedData.length} matches for ${fromDate}`);
        console.log('========================================\n');

    } catch (error) {
        console.error('❌ Error fetching matches:', error);
        showErrorMessage(error.message);
        useMockData();
    } finally {
        isLoading = false;
    }
}

// Show no matches message
function showNoMatchesMessage(date) {
    const gridDiv = document.getElementById('inplay-grid');
    if (gridDiv) {
        // Show a message in the grid
        const noDataMessage = document.createElement('div');
        noDataMessage.className = 'no-matches-message';
        noDataMessage.innerHTML = `
            <div style="text-align: center; padding: 40px 20px; color: #5f6368;">
                <i class="fas fa-calendar-day" style="font-size: 40px; margin-bottom: 15px; display: block; color: #dadce0;"></i>
                <h5>No matches found for ${date}</h5>
                <p style="color: #9aa0a6;">Try selecting a different date or check back later.</p>
            </div>
        `;
        // Clear existing grid content and show message
        // Note: This is a fallback, the grid will still show mock data
    }
}

// Transform API data to match our format
function transformApiData(apiEvents) {
    return apiEvents.map((event, index) => {
        // Extract league name
        let leagueName = event.league_name || event.league || event.competition || 'Unknown League';

        if (!leagueName || leagueName === 'Unknown League') {
            if (event.league_id) {
                leagueName = `League ${event.league_id}`;
            } else {
                leagueName = 'Unknown League';
            }
        }

        // Get team names
        const homeTeam = event.home_team || event.homeTeam || event.home || 'Home';
        const awayTeam = event.away_team || event.awayTeam || event.away || 'Away';

        // Get status
        const status = event.status || event.match_status || '';
        const minute = event.current_minute || event.minute || event.time || 0;

        // Determine timer display
        let timer = '—';
        const isLive = status === 'inprogress' || status === '1st_half' || status === '2nd_half' ||
            status === 'halftime' || status === 'HT' ||
            (minute > 0 && minute < 90 && status !== 'finished' && status !== 'FT');

        const isUpcoming = status === 'notstarted' || status === 'scheduled' || status === 'NS';

        if (isUpcoming) {
            const eventDate = event.event_date || event.date;
            if (eventDate) {
                try {
                    const date = new Date(eventDate);
                    if (!isNaN(date.getTime())) {
                        const hours = String(date.getHours()).padStart(2, '0');
                        const minutes = String(date.getMinutes()).padStart(2, '0');
                        timer = `${hours}:${minutes}`;
                    } else {
                        const timeMatch = eventDate.match(/(\d{2}):(\d{2})/);
                        if (timeMatch) {
                            timer = `${timeMatch[1]}:${timeMatch[2]}`;
                        }
                    }
                } catch (e) {
                    const timeMatch = String(eventDate).match(/(\d{2}):(\d{2})/);
                    if (timeMatch) {
                        timer = `${timeMatch[1]}:${timeMatch[2]}`;
                    }
                }
            }
        } else if (status === 'finished' || status === 'fulltime' || status === 'FT') {
            timer = 'FT';
        } else if (status === 'halftime' || status === 'HT') {
            timer = 'HT';
        } else if (status === 'aet' || status === 'after_extra_time' || status === 'AET') {
            timer = 'AET';
        } else if (status === 'penalties' || status === 'PEN') {
            timer = 'PEN';
        } else if (status === 'cancelled') {
            timer = 'CAN';
        } else if (status === 'postponed') {
            timer = 'POS';
        } else if (status === 'delayed') {
            timer = 'DEL';
        } else if (isLive && minute > 0 && minute < 90) {
            timer = `${minute}'`;
        } else if (isLive && minute >= 90) {
            timer = `${minute}'`;
        } else if (minute > 0 && minute < 90) {
            timer = `${minute}'`;
        } else {
            timer = minute > 0 ? `${minute}'` : '—';
        }

        // Get scores - use null instead of 0 when no data
        const homeScore = event.home_score !== undefined && event.home_score !== null ? event.home_score : null;
        const awayScore = event.away_score !== undefined && event.away_score !== null ? event.away_score : null;
        const homeScoreHT = event.home_score_ht !== undefined && event.home_score_ht !== null ? event.home_score_ht : null;
        const awayScoreHT = event.away_score_ht !== undefined && event.away_score_ht !== null ? event.away_score_ht : null;

        // ============================================
        // MOMENTUM - Handle array from API
        // ============================================
        let momentum = [];

        // Check if event has momentum directly
        if (event.momentum) {
            if (Array.isArray(event.momentum)) {
                momentum = event.momentum;
                console.log(`✅ Got momentum array for event ${event.id}, length: ${momentum.length}`);
            } else if (typeof event.momentum === 'object') {
                // If it's an object but not array, try to convert
                if (event.momentum.home !== undefined && event.momentum.away !== undefined) {
                    // It's a home/away object - convert to array format or keep as is
                    momentum = []; // or handle differently
                }
            }
        }

        // If no momentum, try from stats
        if (momentum.length === 0 && event.stats && event.stats.momentum) {
            if (Array.isArray(event.stats.momentum)) {
                momentum = event.stats.momentum;
                console.log(`✅ Got momentum array from stats for event ${event.id}, length: ${momentum.length}`);
            }
        }

        return {
            id: event.id || `event_${index}`,
            league: leagueName,
            league_id: event.league_id || '',
            country: event.country || '',
            home_team: homeTeam,
            away_team: awayTeam,
            home_team_id: event.home_team_id || event.homeTeamId || '',
            away_team_id: event.away_team_id || event.awayTeamId || '',
            match: `${homeTeam} vs ${awayTeam}`,
            score: homeScore !== null && awayScore !== null ? `${homeScore}-${awayScore}` : null,
            ht_score: homeScoreHT !== null && awayScoreHT !== null ? `${homeScoreHT}-${awayScoreHT}` : null,
            timer: timer,
            momentum: momentum,
            xg: {
                home: event.xg_home !== undefined && event.xg_home !== null ? event.xg_home : null,
                away: event.xg_away !== undefined && event.xg_away !== null ? event.xg_away : null
            },
            shots_on_target: {
                home: event.shots_on_target_home !== undefined && event.shots_on_target_home !== null ? event.shots_on_target_home : null,
                away: event.shots_on_target_away !== undefined && event.shots_on_target_away !== null ? event.shots_on_target_away : null
            },
            shots: {
                home: event.shots_home !== undefined && event.shots_home !== null ? event.shots_home : null,
                away: event.shots_away !== undefined && event.shots_away !== null ? event.shots_away : null
            },
            blocked_shots: {
                home: event.blocked_shots_home !== undefined && event.blocked_shots_home !== null ? event.blocked_shots_home : null,
                away: event.blocked_shots_away !== undefined && event.blocked_shots_away !== null ? event.blocked_shots_away : null
            },
            corners: {
                home: event.corners_home !== undefined && event.corners_home !== null ? event.corners_home : null,
                away: event.corners_away !== undefined && event.corners_away !== null ? event.corners_away : null
            },
            free_kicks: {
                home: event.free_kicks_home !== undefined && event.free_kicks_home !== null ? event.free_kicks_home : null,
                away: event.free_kicks_away !== undefined && event.free_kicks_away !== null ? event.free_kicks_away : null
            },
            throw_ins: {
                home: event.throw_ins_home !== undefined && event.throw_ins_home !== null ? event.throw_ins_home : null,
                away: event.throw_ins_away !== undefined && event.throw_ins_away !== null ? event.throw_ins_away : null
            },
            goal_kicks: {
                home: event.goal_kicks_home !== undefined && event.goal_kicks_home !== null ? event.goal_kicks_home : null,
                away: event.goal_kicks_away !== undefined && event.goal_kicks_away !== null ? event.goal_kicks_away : null
            },
            attacks: {
                home: event.attacks_home !== undefined && event.attacks_home !== null ? event.attacks_home : null,
                away: event.attacks_away !== undefined && event.attacks_away !== null ? event.attacks_away : null
            },
            dangerous_attacks: {
                home: event.dangerous_attacks_home !== undefined && event.dangerous_attacks_home !== null ? event.dangerous_attacks_home : null,
                away: event.dangerous_attacks_away !== undefined && event.dangerous_attacks_away !== null ? event.dangerous_attacks_away : null
            },
            possession: {
                home: event.possession_home !== undefined && event.possession_home !== null ? event.possession_home : null,
                away: event.possession_away !== undefined && event.possession_away !== null ? event.possession_away : null
            },
            duels: {
                home: event.duels_home !== undefined && event.duels_home !== null ? event.duels_home : null,
                away: event.duels_away !== undefined && event.duels_away !== null ? event.duels_away : null
            },
            aerial_duels: {
                home: event.aerial_duels_home !== undefined && event.aerial_duels_home !== null ? event.aerial_duels_home : null,
                away: event.aerial_duels_away !== undefined && event.aerial_duels_away !== null ? event.aerial_duels_away : null
            },
            gk_saves: {
                home: event.gk_saves_home !== undefined && event.gk_saves_home !== null ? event.gk_saves_home : null,
                away: event.gk_saves_away !== undefined && event.gk_saves_away !== null ? event.gk_saves_away : null
            },
            big_saves: {
                home: event.big_saves_home !== undefined && event.big_saves_home !== null ? event.big_saves_home : null,
                away: event.big_saves_away !== undefined && event.big_saves_away !== null ? event.big_saves_away : null
            },
            goals_prevented: {
                home: event.goals_prevented_home !== undefined && event.goals_prevented_home !== null ? event.goals_prevented_home : null,
                away: event.goals_prevented_away !== undefined && event.goals_prevented_away !== null ? event.goals_prevented_away : null
            },
            yellow_cards: {
                home: event.yellow_cards_home !== undefined && event.yellow_cards_home !== null ? event.yellow_cards_home : null,
                away: event.yellow_cards_away !== undefined && event.yellow_cards_away !== null ? event.yellow_cards_away : null
            },
            fouls: {
                home: event.fouls_home !== undefined && event.fouls_home !== null ? event.fouls_home : null,
                away: event.fouls_away !== undefined && event.fouls_away !== null ? event.fouls_away : null
            },
            red_cards: {
                home: event.red_cards_home !== undefined && event.red_cards_home !== null ? event.red_cards_home : null,
                away: event.red_cards_away !== undefined && event.red_cards_away !== null ? event.red_cards_away : null
            },
            offsides: {
                home: event.offsides_home !== undefined && event.offsides_home !== null ? event.offsides_home : null,
                away: event.offsides_away !== undefined && event.offsides_away !== null ? event.offsides_away : null
            },
            saves: {
                home: event.saves_home !== undefined && event.saves_home !== null ? event.saves_home : null,
                away: event.saves_away !== undefined && event.saves_away !== null ? event.saves_away : null
            },
            passes: {
                home: event.passes_home !== undefined && event.passes_home !== null ? event.passes_home : null,
                away: event.passes_away !== undefined && event.passes_away !== null ? event.passes_away : null
            },
            accurate_passes: {
                home: event.accurate_passes_home !== undefined && event.accurate_passes_home !== null ? event.accurate_passes_home : null,
                away: event.accurate_passes_away !== undefined && event.accurate_passes_away !== null ? event.accurate_passes_away : null
            },
            pass_accuracy: {
                home: event.pass_accuracy_home !== undefined && event.pass_accuracy_home !== null ? event.pass_accuracy_home : null,
                away: event.pass_accuracy_away !== undefined && event.pass_accuracy_away !== null ? event.pass_accuracy_away : null
            },
            total_tackles: {
                home: event.total_tackles_home !== undefined && event.total_tackles_home !== null ? event.total_tackles_home : null,
                away: event.total_tackles_away !== undefined && event.total_tackles_away !== null ? event.total_tackles_away : null
            },
            tackles_won: {
                home: event.tackles_won_home !== undefined && event.tackles_won_home !== null ? event.tackles_won_home : null,
                away: event.tackles_won_away !== undefined && event.tackles_won_away !== null ? event.tackles_won_away : null
            },
            interceptions: {
                home: event.interceptions_home !== undefined && event.interceptions_home !== null ? event.interceptions_home : null,
                away: event.interceptions_away !== undefined && event.interceptions_away !== null ? event.interceptions_away : null
            },
            clearances: {
                home: event.clearances_home !== undefined && event.clearances_home !== null ? event.clearances_home : null,
                away: event.clearances_away !== undefined && event.clearances_away !== null ? event.clearances_away : null
            },
            crosses: {
                home: event.crosses_home !== undefined && event.crosses_home !== null ? event.crosses_home : null,
                away: event.crosses_away !== undefined && event.crosses_away !== null ? event.crosses_away : null
            },
            passing_accuracy: {
                home: event.passing_accuracy_home !== undefined && event.passing_accuracy_home !== null ? event.passing_accuracy_home : null,
                away: event.passing_accuracy_away !== undefined && event.passing_accuracy_away !== null ? event.passing_accuracy_away : null
            },
            crossing_accuracy: {
                home: event.crossing_accuracy_home !== undefined && event.crossing_accuracy_home !== null ? event.crossing_accuracy_home : null,
                away: event.crossing_accuracy_away !== undefined && event.crossing_accuracy_away !== null ? event.crossing_accuracy_away : null
            },
            injuries: {
                home: event.injuries_home !== undefined && event.injuries_home !== null ? event.injuries_home : null,
                away: event.injuries_away !== undefined && event.injuries_away !== null ? event.injuries_away : null
            },
            penalties: {
                home: event.penalties_home !== undefined && event.penalties_home !== null ? event.penalties_home : null,
                away: event.penalties_away !== undefined && event.penalties_away !== null ? event.penalties_away : null
            },
            substitutions: {
                home: event.substitutions_home !== undefined && event.substitutions_home !== null ? event.substitutions_home : null,
                away: event.substitutions_away !== undefined && event.substitutions_away !== null ? event.substitutions_away : null
            },
            is_live: isLive,
            is_upcoming: isUpcoming,
            event_date: event.event_date || event.date,
            status: status,
            league_id: event.league_id
        };
    });
}

// Update date range label
function updateDateRangeLabel(dateFrom, dateTo) {
    const label = document.getElementById('dateRangeLabel');
    if (!label) return;

    if (!dateFrom && !dateTo) {
        label.textContent = 'All Time';
        return;
    }

    // If it's a single date
    if (dateFrom === dateTo) {
        const date = new Date(dateFrom + 'T00:00:00');
        const today = new Date();
        const todayStr = today.toISOString().split('T')[0];

        if (dateFrom === todayStr) {
            label.textContent = 'Today';
        } else {
            label.textContent = date.toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric'
            });
        }
        return;
    }

    // Date range
    const from = new Date(dateFrom + 'T00:00:00');
    const to = new Date(dateTo + 'T00:00:00');
    const daysDiff = Math.ceil((to - from) / (1000 * 60 * 60 * 24));

    if (daysDiff === 0) {
        label.textContent = from.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        });
    } else if (daysDiff <= 7) {
        label.textContent = `${daysDiff} Days`;
    } else {
        label.textContent = `${from.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${to.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
    }
}

// Refresh matches from API - SILENT UPDATE (no flicker)
async function refreshMatches() {
    // Don't show loading indicator to prevent flicker
    try {
        let url = '/api/events?';
        const params = [];

        if (currentDateFrom) {
            params.push(`date_from=${currentDateFrom}`);
        }
        if (currentDateTo) {
            params.push(`date_to=${currentDateTo}`);
        }
        if (currentStatus && currentStatus !== 'all') {
            params.push(`status=${currentStatus}`);
        }

        // If no date set, use today
        if (params.length === 0) {
            const today = new Date();
            const todayStr = today.toISOString().split('T')[0];
            params.push(`date_from=${todayStr}`);
            params.push(`date_to=${todayStr}`);
        }

        url += params.join('&');

        const response = await fetch(url);
        const events = await response.json();

        let eventArray = [];
        if (Array.isArray(events)) {
            eventArray = events;
        } else if (events && typeof events === 'object') {
            if (events.events && Array.isArray(events.events)) {
                eventArray = events.events;
            } else if (events.results && Array.isArray(events.results)) {
                eventArray = events.results;
            } else {
                for (const key in events) {
                    if (Array.isArray(events[key])) {
                        eventArray = events[key];
                        break;
                    }
                }
            }
        }

        if (eventArray.length > 0) {
            const newData = transformApiData(eventArray);
            let hasChanges = false;

            // Update existing matches
            newData.forEach(newMatch => {
                const existingIndex = allMatchData.findIndex(m => m.id === newMatch.id);
                if (existingIndex !== -1) {
                    const oldMatch = allMatchData[existingIndex];
                    if (JSON.stringify(oldMatch) !== JSON.stringify(newMatch)) {
                        const keys = ['score', 'timer', 'momentum', 'xg', 'shots', 'shots_on_target', 'blocked_shots', 'corners', 'free_kicks', 'throw_ins', 'goal_kicks', 'attacks', 'dangerous_attacks', 'possession', 'passes', 'accurate_passes', 'pass_accuracy', 'total_tackles', 'tackles_won', 'interceptions', 'clearances', 'duels', 'aerial_duels', 'gk_saves', 'big_saves', 'goals_prevented', 'fouls', 'yellow_cards', 'red_cards', 'substitutions'];
                        keys.forEach(key => {
                            if (JSON.stringify(oldMatch[key]) !== JSON.stringify(newMatch[key])) {
                                if (key === 'score') newMatch._updated = true;
                                else if (key === 'timer') newMatch._timerUpdated = true;
                                else if (key === 'momentum') newMatch._momentumUpdated = true;
                                else if (key === 'xg') newMatch._xgUpdated = true;
                                else if (key === 'shots') newMatch._shotsUpdated = true;
                                else if (key === 'shots_on_target') newMatch._sotUpdated = true;
                                else if (key === 'blocked_shots') newMatch._blockedShotsUpdated = true;
                                else if (key === 'corners') newMatch._cornersUpdated = true;
                                else if (key === 'free_kicks') newMatch._freeKicksUpdated = true;
                                else if (key === 'throw_ins') newMatch._throwInsUpdated = true;
                                else if (key === 'goal_kicks') newMatch._goalKicksUpdated = true;
                                else if (key === 'attacks') newMatch._attacksUpdated = true;
                                else if (key === 'dangerous_attacks') newMatch._dangerousAttacksUpdated = true;
                                else if (key === 'possession') newMatch._possessionUpdated = true;
                                else if (key === 'passes') newMatch._passesUpdated = true;
                                else if (key === 'accurate_passes') newMatch._accuratePassesUpdated = true;
                                else if (key === 'pass_accuracy') newMatch._passAccuracyUpdated = true;
                                else if (key === 'total_tackles') newMatch._totalTacklesUpdated = true;
                                else if (key === 'tackles_won') newMatch._tacklesWonUpdated = true;
                                else if (key === 'interceptions') newMatch._interceptionsUpdated = true;
                                else if (key === 'clearances') newMatch._clearancesUpdated = true;
                                else if (key === 'duels') newMatch._duelsUpdated = true;
                                else if (key === 'ground_duels') newMatch._groundDuelsUpdated = true;
                                else if (key === 'aerial_duels') newMatch._aerialDuelsUpdated = true;
                                else if (key === 'duels_won') newMatch._duelsWonUpdated = true;
                                else if (key === 'gk_saves') newMatch._gkSavesUpdated = true;
                                else if (key === 'big_saves') newMatch._bigSavesUpdated = true;
                                else if (key === 'goals_prevented') newMatch._goalsPreventedUpdated = true;
                                else if (key === 'fouls') newMatch._foulsUpdated = true;
                                else if (key === 'offsides') newMatch._offsidesUpdated = true;
                                else if (key === 'yellow_cards') newMatch._ycUpdated = true;
                                else if (key === 'red_cards') newMatch._rcUpdated = true;
                                else if (key === 'substitutions') newMatch._subsUpdated = true;
                            }
                        });
                        allMatchData[existingIndex] = newMatch;
                        hasChanges = true;
                    }
                } else {
                    allMatchData.push(newMatch);
                    hasChanges = true;
                }
            });

            // Only update grid if there are changes
            if (hasChanges) {
                // ✅ Silent update - no flicker
                filterMatches(currentFilter);
                console.log('🔄 Data updated silently');
            }
        }
    } catch (error) {
        console.error('Error refreshing matches:', error);
    }
}

// Build grouped data
function buildGroupedData(matches) {
    const grouped = {};
    matches.forEach(match => {
        if (!grouped[match.league]) {
            grouped[match.league] = [];
        }
        grouped[match.league].push(match);
    });

    const result = [];
    const sortedLeagues = Object.keys(grouped).sort();

    sortedLeagues.forEach(league => {
        // Sort matches within each league by kickoff time (earliest first), then alphabetically by home team
        const sortedMatches = grouped[league].sort((a, b) => {
            const dateA = a.event_date ? new Date(a.event_date) : null;
            const dateB = b.event_date ? new Date(b.event_date) : null;

            // If both have dates, sort by date
            if (dateA && dateB) {
                if (dateA.getTime() !== dateB.getTime()) {
                    return dateA - dateB;
                }
                // Same date/time, sort alphabetically by home team
                return (a.home_team || '').localeCompare(b.home_team || '');
            }
            // If only one has date, put the one with date first
            if (dateA && !dateB) return -1;
            if (!dateA && dateB) return 1;

            // If no dates, sort alphabetically by home team
            return (a.home_team || '').localeCompare(b.home_team || '');
        });

        const firstMatch = sortedMatches[0];
        const country = firstMatch?.country || '';
        const leagueId = firstMatch?.league_id || '';

        result.push({
            id: `header_${league}`,
            league: league,
            country: country,
            leagueId: leagueId,
            match: '',
            score: '',
            ht_score: '',
            timer: '',
            isGroupHeader: true,
            groupCount: sortedMatches.length,
            home_team: '',
            away_team: '',
            momentum: null,
            xg: null,
            shots_on_target: null,
            corners: null,
            attacks: null,
            possession: null,
            yellow_cards: null,
            red_cards: null,
            substitutions: null
        });
        result.push(...sortedMatches);
    });

    return result;
}

// Store previous values for highlighting
function storePreviousValues(data) {
    data.forEach(row => {
        if (!row.isGroupHeader) {
            const key = row.id;
            previousValues[key] = {
                score: row.score,
                timer: row.timer,
                momentum_home: row.momentum?.home || 0,
                momentum_away: row.momentum?.away || 0,
                xg_home: row.xg?.home || 0,
                xg_away: row.xg?.away || 0,
                sot_home: row.shots_on_target?.home || 0,
                sot_away: row.shots_on_target?.away || 0,
                corners_home: row.corners?.home || 0,
                corners_away: row.corners?.away || 0,
                attacks_home: row.attacks?.home || 0,
                attacks_away: row.attacks?.away || 0,
                possession_home: row.possession?.home || 0,
                possession_away: row.possession?.away || 0,
                yc_home: row.yellow_cards?.home || 0,
                yc_away: row.yellow_cards?.away || 0,
                rc_home: row.red_cards?.home || 0,
                rc_away: row.red_cards?.away || 0,
                subs_home: row.substitutions?.home || 0,
                subs_away: row.substitutions?.away || 0
            };
        }
    });
}

// Current filter
let currentFilter = 'all';

function filterMatches(filterType) {
    currentFilter = filterType;

    clearNoMatchesMessage();

    let filteredData = [];

    // Category filter
    if (filterType === 'all') {
        filteredData = allMatchData;
    } else if (filterType === 'live') {
        filteredData = allMatchData.filter(match => match.is_live === true);
    } else if (filterType === 'upcoming') {
        filteredData = allMatchData.filter(match => match.is_upcoming === true);
    } else if (filterType === 'finished') {
        filteredData = allMatchData.filter(match => {
            const status = match.status || '';
            return status === 'finished' || status === 'fulltime' || status === 'FT' ||
                status === 'aet' || status === 'penalties' || status === 'PEN' ||
                match.timer === 'FT' || match.timer === 'AET' || match.timer === 'PEN';
        });
    }

    // ✅ Apply league filter (multi-select)
    if (selectedLeagues.length > 0) {
        filteredData = filteredData.filter(match => selectedLeagues.includes(match.league));
    }

    const groupedData = buildGroupedData(filteredData);
    rowData = groupedData;

    updateCounts(groupedData);
    gridApi.setRowData(groupedData);

    console.log(`🔍 Filter: ${filterType}, Leagues: ${selectedLeagues.length > 0 ? selectedLeagues.join(', ') : 'All'}, showing ${filteredData.length} matches`);
}

// Show no matches message
function showNoMatchesMessage(date) {
    const gridElement = document.getElementById('inplay-grid');
    if (gridElement) {
        // Create a message overlay
        const existingMessage = document.querySelector('.no-matches-overlay');
        if (existingMessage) existingMessage.remove();

        const overlay = document.createElement('div');
        overlay.className = 'no-matches-overlay';
        overlay.innerHTML = `
            <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:300px;color:#5f6368;padding:20px;">
                <i class="fas fa-calendar-day" style="font-size:48px;color:#dadce0;margin-bottom:16px;"></i>
                <h5 style="font-weight:600;margin-bottom:8px;">No matches found</h5>
                <p style="color:#9aa0a6;font-size:14px;">No matches scheduled for ${date}</p>
                <p style="color:#9aa0a6;font-size:12px;margin-top:4px;">Try selecting a different date</p>
            </div>
        `;
        gridElement.style.position = 'relative';
        gridElement.appendChild(overlay);
    }
}

// Show error message
function showErrorMessage(message) {
    const gridElement = document.getElementById('inplay-grid');
    if (gridElement) {
        const existingMessage = document.querySelector('.no-matches-overlay');
        if (existingMessage) existingMessage.remove();

        const overlay = document.createElement('div');
        overlay.className = 'no-matches-overlay';
        overlay.innerHTML = `
            <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:300px;color:#5f6368;padding:20px;">
                <i class="fas fa-exclamation-triangle" style="font-size:48px;color:#ea4335;margin-bottom:16px;"></i>
                <h5 style="font-weight:600;margin-bottom:8px;">Error loading matches</h5>
                <p style="color:#9aa0a6;font-size:14px;">${message || 'Please try again later'}</p>
            </div>
        `;
        gridElement.style.position = 'relative';
        gridElement.appendChild(overlay);
    }
}

// Clear no matches message
function clearNoMatchesMessage() {
    const existingMessage = document.querySelector('.no-matches-overlay');
    if (existingMessage) existingMessage.remove();
}

// Update counts
function updateCounts(data) {
    const liveMatches = data.filter(m => m.is_live !== false && !m.isGroupHeader);
    const liveCount = document.getElementById('liveCount');
    if (liveCount) liveCount.textContent = liveMatches.length;

    const matches = data.filter(m => !m.isGroupHeader);
    const filterCount = document.getElementById('filterCount');
    const totalCount = document.getElementById('totalCount');
    if (filterCount) filterCount.textContent = matches.length;
    if (totalCount) totalCount.textContent = matches.length;

    // ✅ Update league filter button counter
    const counterDisplay = document.getElementById('matchCountDisplay');
    if (counterDisplay) {
        const total = allMatchData.length;
        const matches = data.filter(m => !m.isGroupHeader);
        counterDisplay.textContent = `${matches.length}/${total}`;
    }
}

// ============================================
// LEAGUE FILTER - Modal Popup
// ============================================
let selectedLeagues = [];  // Empty array = show all leagues

function populateLeagueModal() {
    const container = document.getElementById('leagueCheckboxList');
    if (!container) {
        console.log('❌ leagueCheckboxList not found!');
        return;
    }

    console.log('📊 allMatchData length:', allMatchData.length);

    if (allMatchData.length === 0) {
        console.log('⚠️ No data to populate modal');
        return;
    }

    // Get unique leagues from allMatchData
    const leagues = [...new Set(allMatchData.map(m => m.league))].sort();
    console.log('📊 Leagues found:', leagues);
    console.log('📊 Total leagues:', leagues.length);

    let html = '';
    leagues.forEach(league => {
        const checked = selectedLeagues.includes(league) ? 'checked' : '';
        // Get country for this league from the first match
        const firstMatch = allMatchData.find(m => m.league === league);
        const country = firstMatch?.country || '';
        const countryFullName = getCountryFullName(country);
        const flag = getCountryFlag(countryFullName);

        html += `
            <div class="custom-control custom-checkbox mb-2">
                <input type="checkbox" class="custom-control-input league-modal-checkbox" id="league_${league.replace(/\s/g, '_')}" value="${league}" ${checked}>
                <label class="custom-control-label" for="league_${league.replace(/\s/g, '_')}" style="font-size:14px; cursor:pointer;">
                    ${flag ? `<img src="${flag}" class="country-flag" style="width:18px; height:12px; object-fit:cover; border-radius:2px; margin-right:6px;">` : ''}
                    ${countryFullName ? `<span style="color:#5f6368; font-weight:400; margin-right:4px;">${countryFullName}</span>` : ''}
                    ${league}
                </label>
            </div>
        `;
    });

    container.innerHTML = html;
    updateLeagueFilterLabel();
    console.log('✅ Modal populated with', leagues.length, 'leagues');
}

function updateLeagueFilterLabel() {
    const label = document.getElementById('leagueFilterLabel');
    if (!label) return;

    if (selectedLeagues.length === 0) {
        label.textContent = 'All Leagues';
    } else if (selectedLeagues.length === 1) {
        label.textContent = selectedLeagues[0];
    } else {
        label.textContent = `${selectedLeagues.length} Leagues`;
    }
}

function applyLeagueFilterFromModal() {
    const checkboxes = document.querySelectorAll('.league-modal-checkbox:checked');
    selectedLeagues = [];
    checkboxes.forEach(cb => {
        selectedLeagues.push(cb.value);
    });

    updateLeagueFilterLabel();
    $('#leagueModal').modal('hide');
    filterMatches(currentFilter);
}

// Expand/Collapse all
function expandAll() {
    const leagues = [...new Set(allMatchData.map(m => m.league))];
    leagues.forEach(league => {
        expandedGroups[league] = true;
    });

    const data = buildGroupedData(allMatchData);
    rowData = data;
    gridApi.setRowData(data);
    updateCounts(data);
}

function collapseAll() {
    const leagues = [...new Set(allMatchData.map(m => m.league))];
    leagues.forEach(league => {
        expandedGroups[league] = false;
    });

    const data = buildGroupedData(allMatchData);
    rowData = data;
    gridApi.setRowData(data);
    updateCounts(data);
}

// Initialize
document.addEventListener('DOMContentLoaded', function () {
    const gridDiv = document.getElementById('inplay-grid');
    if (gridDiv) {
        new agGrid.Grid(gridDiv, gridOptions);
    }

    document.querySelector('.tg-channel-bar__close')?.addEventListener('click', function () {
        this.closest('.tg-channel-bar').style.display = 'none';
    });

    // Filter buttons (new location)
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', function (e) {
            e.preventDefault();
            const filter = this.dataset.filter;

            // Update active state
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            this.classList.add('active');

            filterMatches(filter);
        });
    });

    // ============================================
    // STATS MODAL - Populate column toggles
    // ============================================
    populateStatsModal();

    // Add "Show All" and "Hide All" buttons to modal footer
    const modalFooter = document.querySelector('#statsModal .modal-footer');
    if (modalFooter) {
        modalFooter.innerHTML = `
            <button type="button" class="btn btn-secondary" data-dismiss="modal">Close</button>
            <button type="button" class="btn btn-outline-secondary" id="showAllColumns">Show All</button>
            <button type="button" class="btn btn-outline-secondary" id="hideAllColumns">Hide All</button>
        `;

        document.getElementById('showAllColumns')?.addEventListener('click', showAllColumns);
        document.getElementById('hideAllColumns')?.addEventListener('click', hideAllColumns);
    }

    // Expand/Collapse buttons
    const expandBtn = document.getElementById('expandAll');
    if (expandBtn) {
        expandBtn.addEventListener('click', expandAll);
    }

    const collapseBtn = document.getElementById('collapseAll');
    if (collapseBtn) {
        collapseBtn.addEventListener('click', collapseAll);
    }

    // ============================================
    // LEAGUE MODAL - Event Listeners
    // ============================================
    // Select All
    document.getElementById('selectAllLeaguesModal')?.addEventListener('click', function () {
        document.querySelectorAll('.league-modal-checkbox').forEach(cb => {
            cb.checked = true;
        });
    });

    // Clear All
    document.getElementById('clearAllLeaguesModal')?.addEventListener('click', function () {
        document.querySelectorAll('.league-modal-checkbox').forEach(cb => {
            cb.checked = false;
        });
    });

    // Apply button
    document.getElementById('applyLeagueFilterBtn')?.addEventListener('click', function () {
        applyLeagueFilterFromModal();
    });

    // When modal opens, populate with current selections
    $('#leagueModal').on('show.bs.modal', function () {
        populateLeagueModal();
    });

    // ============================================
    // DATE PICKER - Load data ONCE on page load
    // ============================================
    const datePicker = document.getElementById('datePicker');
    const fetchBtn = document.getElementById('fetchDateBtn');

    if (datePicker) {
        // Set default to today
        const today = new Date();
        const todayStr = today.toISOString().split('T')[0];
        datePicker.value = todayStr;
        console.log('📅 Date picker initialized to:', todayStr);

        // ✅ ONLY LOAD ONCE - No repeated loading
        // Use a flag to prevent multiple loads
        if (!window._dataLoaded) {
            window._dataLoaded = true;
            fetchMatches(todayStr, todayStr, 'all');
            updateDateRangeLabel(todayStr, todayStr);
        }
    }

    // Fetch button click
    if (fetchBtn && datePicker) {
        fetchBtn.addEventListener('click', function (e) {
            e.preventDefault();
            const selectedDate = datePicker.value;
            console.log('🔍 Fetch button clicked! Selected date:', selectedDate);

            if (selectedDate) {
                clearNoMatchesMessage();
                fetchMatches(selectedDate, selectedDate, 'all');
                updateDateRangeLabel(selectedDate, selectedDate);
            } else {
                alert('Please select a date');
            }
        });
    }

    // Enter key on date picker
    if (datePicker) {
        datePicker.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                const selectedDate = datePicker.value;
                console.log('🔍 Enter key pressed! Selected date:', selectedDate);

                if (selectedDate) {
                    clearNoMatchesMessage();
                    fetchMatches(selectedDate, selectedDate, 'all');
                    updateDateRangeLabel(selectedDate, selectedDate);
                }
            }
        });
    }

    // ✅ AUTO-FETCH ON DATE CHANGE (but only when user selects, not on init)
    if (datePicker) {
        datePicker.addEventListener('change', function () {
            const selectedDate = this.value;
            console.log('📅 Date changed to:', selectedDate);

            if (selectedDate) {
                clearNoMatchesMessage();
                fetchMatches(selectedDate, selectedDate, 'all');
                updateDateRangeLabel(selectedDate, selectedDate);
            }
        });
    }

    // ✅ AUTO-REFRESH - Only update data, no page refresh
    // Use a longer interval and only refresh if data exists
    setInterval(() => {
        if (gridApi && !isLoading && allMatchData.length > 0) {
            console.log('🔄 Auto-refreshing data...');
            refreshMatches();
        }
    }, 10000); // 10 seconds - less frequent
});