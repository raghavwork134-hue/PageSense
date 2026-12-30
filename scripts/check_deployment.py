"""Check a deployed PageSense API's liveness and readiness endpoints."""
import argparse
import sys
import requests


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("base_url", help="Base URL, e.g. https://pagesense-api.onrender.com")
    args = parser.parse_args()
    base = args.base_url.rstrip("/")
    failed = False
    for path in ("/health", "/ready"):
        try:
            response = requests.get(base + path, timeout=30)
            print(f"{path}: HTTP {response.status_code} - {response.text[:500]}")
            if response.status_code != 200:
                failed = True
        except requests.RequestException as exc:
            print(f"{path}: ERROR - {exc}")
            failed = True
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
