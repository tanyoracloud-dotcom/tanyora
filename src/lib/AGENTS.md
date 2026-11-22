# Account data reads
- Referral identifiers are backend-generated aliases; retain legacy numeric codes so old invitations remain valid.
- Home, Content and Shared use the same user-scoped owned-file query with cancellation and stable backend paging; failed pages must reject rather than silently return empty or incomplete libraries.
- Retain complete library totals until a separately tested backend aggregate and lazy-list design replaces full collection; bounded per-request paging is not a guarantee of constant total memory or production capacity.
# Legal audience
- Shared public legal/help URLs stay app-focused; website financial and Telegram account disclosures live in /website-financial-policy linked from website Earnings and the marketing footer, not the app legal footer, so existing APK policy links remain usable.
