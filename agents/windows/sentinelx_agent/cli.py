"""
SentinelX Windows Endpoint Agent CLI
Command-line interface supporting agent enrollment, foreground runtime execution,
status reporting, and connectivity testing.
"""

from __future__ import annotations

import argparse
import getpass
import logging
import os
import sys
import time
from pathlib import Path

from .client.api_client import SentinelXClient
from .client.enrollment import enroll_agent, EnrollmentError
from .config import AgentConfig
from .runtime import AgentRuntime
from .security.credentials import load_credentials, has_credentials
from .spool.sqlite_spool import SQLiteSpool


def setup_logging(level_name: str = "INFO") -> None:
    """Configures structured console logging with ISO-8601 UTC timestamps."""
    numeric_level = getattr(logging, level_name.upper(), logging.INFO)
    logging.Formatter.converter = time.gmtime
    logging.basicConfig(
        level=numeric_level,
        format="%(asctime)s.%(msecs)03dZ [%(levelname)s] [%(name)s] %(message)s",
        datefmt="%Y-%m-%dT%H:%M:%S",
    )


def _resolve_enrollment_token(args: argparse.Namespace) -> str:
    """Resolves enrollment token securely via file, stdin, env var, interactive prompt, or legacy --token."""
    token_file = getattr(args, "token_file", None)
    if token_file:
        return Path(token_file).read_text(encoding="utf-8").strip()
    if getattr(args, "token_stdin", False):
        return sys.stdin.read().strip()
    env_token = os.environ.get("SENTINELX_ENROLLMENT_TOKEN", "").strip()
    if env_token:
        return env_token
    cli_token = getattr(args, "token", None)
    if cli_token:
        print(
            "[WARN] Passing --token on the command line exposes secrets in process listings. "
            "Prefer SENTINELX_ENROLLMENT_TOKEN, --token-file, or --token-stdin.",
            file=sys.stderr,
        )
        return str(cli_token).strip()
    if sys.stdin.isatty():
        return getpass.getpass("Enter SentinelX enrollment token: ").strip()
    return ""


def cmd_enroll(args: argparse.Namespace) -> int:
    """Handles 'sentinelx-agent enroll'."""
    setup_logging()

    try:
        token: str = _resolve_enrollment_token(args)
    except OSError as e:
        print(f"[ERROR] Failed to read enrollment token: {e}", file=sys.stderr)
        return 1
    if not token or not token.startswith("set_"):
        print("[ERROR] A valid enrollment token starting with 'set_' is required.", file=sys.stderr)
        return 1

    config = AgentConfig.load(args.config)
    gateway_url = args.gateway or config.gateway_url
    ca_cert = getattr(args, "ca_cert", None)
    ca_cert_path = Path(ca_cert) if isinstance(ca_cert, (str, Path)) and ca_cert else config.ca_cert_path
    allow_insecure_val = getattr(args, "allow_insecure_http", None)
    allow_insecure = bool(allow_insecure_val) if isinstance(allow_insecure_val, bool) else config.allow_insecure_http

    print(f"[*] Enrolling with SentinelX Ingestion Gateway at {gateway_url}...")
    try:
        result = enroll_agent(
            gateway_url=gateway_url,
            enrollment_token=token,
            credentials_path=config.credentials_path,
            verify_tls=config.verify_tls,
            ca_cert_path=ca_cert_path,
            allow_insecure_http=allow_insecure,
        )
        print(f"[+] Enrollment successful!")
        print(f"    Agent ID: {result['agent_id']}")
        print(f"    Gateway:  {result['gateway_url']}")
        print(f"    Credentials encrypted and saved with Windows DPAPI.")
        print(f"[*] You can now start the agent using: sentinelx-agent run")
        return 0
    except EnrollmentError as e:
        print(f"[-] Enrollment failed: {e}", file=sys.stderr)
        return 1
    except Exception as e:
        print(f"[-] Unexpected error during enrollment: {e}", file=sys.stderr)
        return 1


def cmd_run(args: argparse.Namespace) -> int:
    """Handles 'sentinelx-agent run'."""
    config = AgentConfig.load(args.config)
    setup_logging(config.log_level)

    if not has_credentials(config.credentials_path):
        print(
            f"[-] No valid credentials found at {config.credentials_path}.\n"
            "    Please enroll the agent first using SENTINELX_ENROLLMENT_TOKEN, "
            "--token-file, or --token-stdin: sentinelx-agent enroll --token-file <path>",
            file=sys.stderr,
        )
        return 1

    runtime = AgentRuntime(config)
    try:
        runtime.start()
        return 0
    except KeyboardInterrupt:
        runtime.stop()
        return 0
    except Exception as e:
        logging.getLogger("sentinelx").critical(f"Agent runtime fatal failure: {e}", exc_info=True)
        return 1


def cmd_status(args: argparse.Namespace) -> int:
    """Handles 'sentinelx-agent status'."""
    config = AgentConfig.load(args.config)

    print("========================================")
    print(" SentinelX Windows Endpoint Agent Status")
    print("========================================")
    print(f"Agent Version:     {config.agent_version}")
    print(f"Data Directory:    {config.data_dir}")
    print(f"Gateway URL:       {config.gateway_url}")
    print(f"Credentials Path:  {config.credentials_path}")

    creds = load_credentials(config.credentials_path)
    if creds:
        print(f"Registration:      ENROLLED")
        print(f"Agent ID:          {creds['agent_id']}")
        print(f"Key Prefix:        agk_live_...")
    else:
        print(f"Registration:      NOT ENROLLED (Missing DPAPI credentials)")

    # Inspect SQLite spool
    if config.spool_db_path.exists():
        try:
            spool = SQLiteSpool(config.spool_db_path, read_only=True)
            stats = spool.get_spool_stats()
            print(f"Spool DB:          ONLINE ({stats['db_size_mb']} MB)")
            print(f"Buffered Pending:  {stats['pending_events']} events")
            print(f"In-Flight Events:  {stats['in_flight_events']} events")
            print(f"Dead-Lettered:     {stats.get('dead_letter_events', 0)} events")
            print(f"Total History:     {stats['total_events']} events")
            print("Channel Checkpoints:")
            for ch, rid in stats["checkpoints"].items():
                print(f"  - {ch}: record {rid}")
        except Exception as e:
            print(f"Spool DB:          ERROR ({e})")
    else:
        print("Spool DB:          NOT INITIALIZED")

    print("========================================")
    return 0


def cmd_test_connection(args: argparse.Namespace) -> int:
    """Handles 'sentinelx-agent test-connection'."""
    config = AgentConfig.load(args.config)
    gateway_url = args.gateway or config.gateway_url
    ca_cert = getattr(args, "ca_cert", None)
    ca_cert_path = Path(ca_cert) if isinstance(ca_cert, (str, Path)) and ca_cert else config.ca_cert_path
    allow_insecure_val = getattr(args, "allow_insecure_http", None)
    allow_insecure = bool(allow_insecure_val) if isinstance(allow_insecure_val, bool) else config.allow_insecure_http

    print(f"[*] Testing network reachability to {gateway_url}...")
    client = SentinelXClient(
        gateway_url,
        verify_tls=config.verify_tls,
        ca_cert_path=ca_cert_path,
        allow_insecure_http=allow_insecure,
    )

    try:
        health = client.check_health()
        print(f"[+] Gateway connection successful!")
        print(f"    Status:      {health.get('status', 'OK')}")
        print(f"    Environment: {health.get('environment', 'unknown')}")
        print(f"    Version:     {health.get('version', 'unknown')}")
        return 0
    except Exception as e:
        print(f"[-] Gateway connection failed: {e}", file=sys.stderr)
        return 1
    finally:
        client.close()


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="sentinelx-agent",
        description="SentinelX Native Windows Endpoint Security Telemetry Agent",
    )
    parser.add_argument("--config", "-c", type=str, help="Path to agent configuration file")
    parser.add_argument("--ca-cert", type=str, help="Path to custom CA certificate bundle for HTTPS")
    parser.add_argument(
        "--allow-insecure-http",
        action="store_true",
        default=None,
        help="Explicitly allow plaintext HTTP on isolated private networks (disabled by default)",
    )

    subparsers = parser.add_subparsers(dest="command", required=True)

    # Subcommand: enroll
    enroll_parser = subparsers.add_parser("enroll", help="Enroll this endpoint using an administrator token")
    enroll_parser.add_argument("--token", "-t", required=False, help="Single-use enrollment token ('set_*') [deprecated: prefer SENTINELX_ENROLLMENT_TOKEN, --token-file, or --token-stdin]")
    enroll_parser.add_argument("--token-file", type=str, help="Path to a file containing the enrollment token")
    enroll_parser.add_argument("--token-stdin", action="store_true", help="Read the enrollment token from standard input")
    enroll_parser.add_argument("--gateway", "-g", help="Override SentinelX Gateway URL")
    enroll_parser.add_argument("--ca-cert", type=str, help="Path to custom CA certificate bundle for HTTPS")
    enroll_parser.add_argument(
        "--allow-insecure-http",
        action="store_true",
        default=None,
        help="Explicitly allow plaintext HTTP on isolated private networks (disabled by default)",
    )

    # Subcommand: run
    subparsers.add_parser("run", help="Run the agent in foreground / interactive mode")

    # Subcommand: status
    subparsers.add_parser("status", help="Display local agent status, identity, and spool queue depth")

    # Subcommand: test-connection
    test_parser = subparsers.add_parser("test-connection", help="Test connectivity to SentinelX Ingestion Gateway")
    test_parser.add_argument("--gateway", "-g", help="Override SentinelX Gateway URL to test")
    test_parser.add_argument("--ca-cert", type=str, help="Path to custom CA certificate bundle for HTTPS")
    test_parser.add_argument(
        "--allow-insecure-http",
        action="store_true",
        default=None,
        help="Explicitly allow plaintext HTTP on isolated private networks (disabled by default)",
    )

    return parser


def main() -> None:
    parser = build_parser()
    args = parser.parse_args()

    dispatch = {
        "enroll": cmd_enroll,
        "run": cmd_run,
        "status": cmd_status,
        "test-connection": cmd_test_connection,
    }

    cmd_fn = dispatch.get(args.command)
    if cmd_fn:
        sys.exit(cmd_fn(args))
    else:
        parser.print_help()
        sys.exit(1)


if __name__ == "__main__":
    main()

