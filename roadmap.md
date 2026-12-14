# Roadmap

- [x] Unique case-insensitive nicknames and stable player IDs
- [x] First nickname change free; subsequent changes cost 25,000 coins atomically
- [x] Player search, friend requests, accept/reject and remove friends
- [ ] Verify paid rename and accepting a request with two real accounts; blocker: needs a second account

- [x] Add managed Apple sign-in alongside Google and email
- [x] Verify password sign-in/sign-out, private code join, readiness, full match, chat, saved rewards and AI analysis
- [x] Verify voice join/connection/leave with browser test microphones
- [ ] Complete Apple and Google sign-in with real provider accounts; blocker: requires account-owner approval
- [ ] Verify voice with real microphones on separate devices; blocker: requires two people/devices

- [x] Entry fee: 100 coins per match, charged on the server when the match starts
- [x] Coin packs for real money via Stripe (own account)
- [ ] Watch a video to earn 1,450 coins (AdMob in store app). Blocked: needs AdMob rewarded ad unit IDs
- [x] Store app setup (Capacitor shell, MOBILE.md)
- [x] Player voice chat (direct between players, phase-muted)

## Dec 2026 requests
- [x] Card-table design for room, match, results, chat and voice controls
- [x] Verify four-player phase cycle and results; prevent duplicate phase events from concurrent polls
- [x] Redesign: less "AI" look (noir ink/brass/oxblood), audit app, suggest world-class additions
- [x] Skin prices scale by rarity up to 3,000,000 coins
- [x] Room stake 1,000–50,000,000 coins (replaces 100 entry fee); winners split pot
- [x] Profile: all-time winnings + current season winnings (season = calendar month)
- [x] New players start with 10,000 coins; existing balances unchanged
- [ ] Improve newcomer guidance and open recent matches from the dashboard
- [ ] Show stakes before joining public rooms; add loading/error recovery
- [ ] Add one-tap room invite sharing and an accessible match timer
- [ ] Add an interactive replay of completed matches with actions, votes and key events
