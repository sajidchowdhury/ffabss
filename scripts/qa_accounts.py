#!/usr/bin/env python3
"""Phase 8 QA matrix for the accounting module.

Run against a local dev server:
    SEED_ADMIN_EMAIL=... SEED_ADMIN_PASSWORD=... python3 scripts/qa_accounts.py

Covers:
  - role access (SUPER_ADMIN, ADMIN, EDITOR, COMMITTEE_MANAGER, COMPLAINT_MANAGER)
  - unauthenticated access
  - entry validation (zero/negative amount, future/invalid date)
  - duplicate head and HTML-in-remarks hardening

Temporary users are created and deleted through the admin API.
"""
from __future__ import annotations

import os
import sys
import time
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

import requests

BASE = os.environ.get("QA_BASE_URL", "http://localhost:3000").rstrip("/")
ADMIN_EMAIL = os.environ.get("SEED_ADMIN_EMAIL") or os.environ.get("QA_ADMIN_EMAIL")
ADMIN_PASSWORD = os.environ.get("SEED_ADMIN_PASSWORD") or os.environ.get("QA_ADMIN_PASSWORD")

if not ADMIN_EMAIL or not ADMIN_PASSWORD:
    env_path = Path(__file__).resolve().parents[1] / ".env"
    if env_path.exists():
        for line in env_path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            key = key.strip()
            value = value.strip().strip('"').strip("'")
            if key == "SEED_ADMIN_EMAIL":
                ADMIN_EMAIL = value
            elif key == "SEED_ADMIN_PASSWORD":
                ADMIN_PASSWORD = value

if not ADMIN_EMAIL or not ADMIN_PASSWORD:
    sys.exit("Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (or run with .env present).")

TZ = ZoneInfo("Asia/Dhaka")
NOW = datetime.now(TZ)
TODAY = NOW.date().isoformat()
MONTH_START = TODAY[:8] + "01"
MONTH_END = (NOW.replace(day=28) + timedelta(days=4)).replace(day=1) - timedelta(days=1)
REPORT_RANGE = f"from={MONTH_START}&to={MONTH_END.date().isoformat()}"

results: list[tuple[str, object, object, bool]] = []


def check(name: str, actual: object, expected: object) -> bool:
    ok = actual == expected
    results.append((name, actual, expected, ok))
    print(f"{'PASS' if ok else 'FAIL'}  {name}: {actual!r} (expected {expected!r})")
    return ok


def session() -> requests.Session:
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


def req(s: requests.Session, method: str, path: str, **kwargs) -> requests.Response:
    return s.request(method, f"{BASE}{path}", allow_redirects=False, timeout=30, **kwargs)


def login(s: requests.Session, email: str, password: str) -> requests.Response:
    return req(s, "POST", "/api/admin/login", json={"email": email, "password": password})


def status(s: requests.Session, method: str, path: str, **kwargs) -> int:
    return req(s, method, path, **kwargs).status_code


def run_role(role: str, email: str, password: str, allowed: bool, pages: list[str], apis: list[str]) -> None:
    s = session()
    r = login(s, email, password)
    if r.status_code != 200:
        check(f"{role} login", r.status_code, 200)
        return
    for path in pages:
        check(f"{role} page {path}", status(s, "GET", path), 200)
    for path in apis:
        check(f"{role} api {path}", status(s, "GET", path), 200 if allowed else 403)


def main() -> None:
    sa = session()
    r = login(sa, ADMIN_EMAIL, ADMIN_PASSWORD)
    if r.status_code != 200:
        sys.exit(f"Super admin login failed: {r.status_code} {r.text[:200]}")

    heads_response = req(sa, "GET", "/api/admin/accounts/heads")
    if heads_response.status_code != 200:
        sys.exit(f"Could not load heads: {heads_response.status_code}")
    heads = heads_response.json()["heads"]
    income_head = next((h for h in heads if h["type"] == "INCOME" and h["isActive"]), None)
    if not income_head:
        sys.exit("No active income head found — run the seed first.")
    head_id = income_head["id"]

    pages = [
        "/admin/accounts",
        "/admin/accounts/heads",
        f"/admin/accounts/heads/{head_id}",
        "/admin/accounts/income",
        "/admin/accounts/expense",
        "/admin/accounts/report",
        "/admin/accounts/settings",
        f"/admin/accounts/report/print?{REPORT_RANGE}",
    ]
    apis = [
        "/api/admin/accounts/heads",
        "/api/admin/accounts/entries?type=INCOME",
        f"/api/admin/accounts/report?{REPORT_RANGE}",
        "/api/admin/accounts/settings",
    ]

    run_role("SUPER_ADMIN", ADMIN_EMAIL, ADMIN_PASSWORD, True, pages, apis)

    suffix = str(int(time.time()))
    users: dict[str, dict[str, object]] = {}
    for role in ["ADMIN", "EDITOR", "COMMITTEE_MANAGER", "COMPLAINT_MANAGER"]:
        email = f"qa-{role.lower()}-{suffix}@fabss.test"
        payload = {
            "name": f"QA {role}",
            "email": email,
            "password": "QaTest@2026",
            "role": role,
            "isActive": True,
        }
        r = req(sa, "POST", "/api/admin/users", json=payload)
        if r.status_code == 201:
            users[role] = {
                "id": r.json()["user"]["id"],
                "email": email,
                "password": "QaTest@2026",
            }
        else:
            print(f"WARN could not create {role}: {r.status_code} {r.text[:160]}")

    for role, info in users.items():
        run_role(role, str(info["email"]), str(info["password"]), role == "ADMIN", pages, apis)

    anon = session()
    check("anon api entries", status(anon, "GET", "/api/admin/accounts/entries?type=INCOME"), 401)
    check("anon page accounts redirect", status(anon, "GET", "/admin/accounts"), 307)

    def create_entry(payload: dict[str, object]) -> requests.Response:
        return req(sa, "POST", "/api/admin/accounts/entries", json=payload)

    check(
        "entry zero amount",
        create_entry({"type": "INCOME", "headId": head_id, "amount": 0, "entryDate": TODAY, "paymentMode": "CASH"}).status_code,
        400,
    )
    check(
        "entry negative amount",
        create_entry({"type": "INCOME", "headId": head_id, "amount": -5, "entryDate": TODAY, "paymentMode": "CASH"}).status_code,
        400,
    )
    check(
        "entry future date",
        create_entry({"type": "INCOME", "headId": head_id, "amount": 10, "entryDate": "2099-01-01", "paymentMode": "CASH"}).status_code,
        400,
    )
    check(
        "entry invalid date",
        create_entry({"type": "INCOME", "headId": head_id, "amount": 10, "entryDate": "2026-02-30", "paymentMode": "CASH"}).status_code,
        400,
    )

    duplicate = req(
        sa,
        "POST",
        "/api/admin/accounts/heads",
        json={
            "type": "INCOME",
            "nameBn": income_head["nameBn"],
            "code": "",
            "description": "",
            "sortOrder": 0,
            "isActive": True,
        },
    )
    check("duplicate head", duplicate.status_code, 409)

    html = create_entry(
        {
            "type": "INCOME",
            "headId": head_id,
            "amount": 10,
            "entryDate": TODAY,
            "remarks": "<script>alert(1)</script> hello",
            "paymentMode": "CASH",
        }
    )
    check("entry with html remarks", html.status_code, 201)
    if html.status_code == 201:
        entry_id = html.json()["entry"]["id"]
        detail = req(sa, "GET", f"/api/admin/accounts/entries/{entry_id}")
        remarks = detail.json().get("entry", {}).get("remarks", "")
        check("html stripped from remarks", "<script>" not in remarks and "alert(1)" in remarks, True)
        req(sa, "DELETE", f"/api/admin/accounts/entries/{entry_id}")

    for info in users.values():
        req(sa, "DELETE", f"/api/admin/users/{info['id']}")

    failed = [item for item in results if not item[3]]
    print(f"\n{len(results) - len(failed)}/{len(results)} checks passed")
    if failed:
        print("Failed checks:")
        for name, actual, expected, _ in failed:
            print(f"  - {name}: {actual!r} != {expected!r}")
        sys.exit(1)


if __name__ == "__main__":
    main()
