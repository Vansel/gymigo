import base64
import hashlib
import hmac
import os
import secrets
import time

from fastapi import HTTPException, Request

SESSION_AGE = 7 * 86400
UNAUTHORIZED = 401


def verify_deployment():
    if os.getenv("GYMIGO_DEV") == "1":
        return
    if not os.getenv("GYMIGO_USERNAME") or not os.getenv("GYMIGO_PASSWORD") or len(os.getenv("GYMIGO_SESSION_SECRET", "")) < 32:
        raise RuntimeError("Ustaw GYMIGO_USERNAME, GYMIGO_PASSWORD i GYMIGO_SESSION_SECRET (minimum 32 znaki)")


def protect(request: Request):
    if os.getenv("GYMIGO_DEV") == "1":
        return
    encoded = request.headers.get("authorization", "").partition(" ")
    try:
        if encoded[0].lower() != "basic":
            raise ValueError
        name, password = base64.b64decode(encoded[2], validate=True).decode().split(":", 1)
        if secrets.compare_digest(name.encode(), os.environ["GYMIGO_USERNAME"].encode()) & secrets.compare_digest(
            password.encode(), os.environ["GYMIGO_PASSWORD"].encode()
        ):
            return
    except (ValueError, UnicodeError):
        pass
    raise HTTPException(401, "Zaloguj się do Gymigo", headers={"WWW-Authenticate": 'Basic realm="Gymigo", charset="UTF-8"'})


def make_token(profile, pin_version):
    body = f"{profile}.{pin_version}.{int(time.time()) + SESSION_AGE}"
    return f"{body}.{sign(body)}"


def sign(body):
    secret = os.getenv("GYMIGO_SESSION_SECRET", "gymigo-local-development-only")
    return hmac.new(secret.encode(), body.encode(), hashlib.sha256).hexdigest()


def current_profile(request: Request):
    token = request.headers.get("x-gymigo-session", "")
    try:
        profile, version, expiry, signature = token.split(".")
        if not hmac.compare_digest(signature.encode(), sign(token.rsplit(".", 1)[0]).encode()) or int(expiry) < time.time():
            raise ValueError
        user = request.app.state.db.users.find_one({"_id": profile, "pin_version": int(version)})
        if user:
            return profile
    except ValueError:
        pass
    raise HTTPException(UNAUTHORIZED, "Wybierz profil, aby kontynuować")


def hash_pin(pin, salt=None):
    if salt is None:
        salt = secrets.token_hex(16)
    hashed = hashlib.pbkdf2_hmac("sha256", pin.encode(), bytes.fromhex(salt), 200_000).hex()
    return f"{salt}:{hashed}"


def pin_matches(user, pin):
    stored = user.get("pin_hash")
    if not stored:
        return not pin
    return hmac.compare_digest(stored, hash_pin(pin, stored.partition(":")[0]))
