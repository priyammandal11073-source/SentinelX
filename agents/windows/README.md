# SentinelX — Windows Endpoint Agent (Reserved)

This directory is reserved for the native Python Windows 11 Endpoint Agent.

## Implementation Plan
- Implemented in Phase 1 (Stage 2) following core foundation setup.
- Utilizes native Windows Event Log APIs (`win32evtlog` / `winevt`).
- Buffers events in local SQLite FIFO spool (`agent_buffer.db`).
- Subscribes to Windows Security channels (Event IDs 4624, 4625, 4688, 4672, 7045).
