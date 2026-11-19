# Telegram workflows
- Telegram webhooks verify a bot-specific secret before durable queuing; account pairing is private-chat-only, short-lived and single-use, with server-derived ownership.
- Telegram uploads reuse private Drive mappings and the existing scanner; return links only after file_is_shareable passes, never bypass failed scans or report holds.