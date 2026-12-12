"""Which model does which job, and where its key comes from.

Keys are never written to a file: they are read from the environment or the macOS Keychain, and a key entered in
the lab is stored in the Keychain. The role assignment (provider + model per role) is saved in data/settings.json."""
import json
import os
import shutil
import subprocess

from .config import DATA, MODEL

PROVIDERS = {
    "claude": {"label": "Claude (Anthropic)", "env": "ANTHROPIC_API_KEY", "account": "anthropic", "service": "anthropic-api-key",
               "models": ["claude-fable-5-2", "claude-opus-5-5"], "default": MODEL, "key_hint": "sk-ant-..."},
    "openai": {"label": "OpenAI", "env": "OPENAI_API_KEY", "account": "openai", "service": "openai-api-key",
               "models": ["gpt-5", "gpt-5-mini", "gpt-4.1"], "default": "gpt-5", "key_hint": "sk-..."},
}
# extract = the three extraction requests; review = the BoQ audit and the fidelity review
ROLES = {"extract": "Extraction", "review": "Audit and review"}
FILE = DATA / "settings.json"
_keys: dict[str, str] = {}


KEYS_FILE = DATA / "keys.json"            # used only where there is no Keychain (the Linux server image)
HAS_KEYCHAIN = shutil.which("security") is not None


def _file_keys() -> dict:
    try:
        return json.loads(KEYS_FILE.read_text(encoding="utf-8")) if KEYS_FILE.exists() else {}
    except ValueError:
        return {}


def key(provider: str) -> str | None:
    """The provider's API key: environment first, then the Keychain (or the server's key file). None when there is none."""
    if provider in _keys:
        return _keys[provider]
    p = PROVIDERS[provider]
    value = os.environ.get(p["env"]) or None
    if not value and HAS_KEYCHAIN:
        try:
            out = subprocess.run(["security", "find-generic-password", "-a", p["account"], "-s", p["service"], "-w"],
                                 capture_output=True, text=True, timeout=10)
            value = out.stdout.strip() or None if out.returncode == 0 else None
        except (OSError, subprocess.SubprocessError):
            value = None
    if not value and not HAS_KEYCHAIN:
        value = _file_keys().get(provider) or None
    if value:
        _keys[provider] = value
    return value


def store_key(provider: str, value: str) -> None:
    """Saves a key and uses it from now on: in the macOS Keychain, or on a server in a file readable by the service only."""
    p = PROVIDERS[provider]
    if HAS_KEYCHAIN:
        try:
            done = subprocess.run(["security", "add-generic-password", "-U", "-a", p["account"], "-s", p["service"], "-w", value],
                                  capture_output=True, text=True, timeout=10)
        except (OSError, subprocess.SubprocessError) as e:
            raise RuntimeError(f"Could not reach the Keychain: {e}") from None
        if done.returncode != 0:
            raise RuntimeError(f"The Keychain refused the key: {done.stderr.strip() or done.returncode}")
    else:
        DATA.mkdir(parents=True, exist_ok=True)
        keys = {**_file_keys(), provider: value}
        KEYS_FILE.touch(mode=0o600, exist_ok=True)
        os.chmod(KEYS_FILE, 0o600)
        KEYS_FILE.write_text(json.dumps(keys), encoding="utf-8")
    _keys[provider] = value


def roles() -> dict:
    """{role: {provider, model}} — saved choices over the defaults (everything on Claude)."""
    saved = {}
    if FILE.exists():
        try:
            saved = json.loads(FILE.read_text(encoding="utf-8"))
        except ValueError:
            saved = {}
    out = {}
    for role in ROLES:
        choice = saved.get(role) or {}
        provider = choice.get("provider") if choice.get("provider") in PROVIDERS else "claude"
        out[role] = {"provider": provider, "model": (choice.get("model") or "").strip() or PROVIDERS[provider]["default"]}
    return out


def save_roles(new: dict) -> dict:
    current = roles()
    for role in ROLES:
        choice = new.get(role) or {}
        if choice.get("provider") in PROVIDERS:
            provider = choice["provider"]
            current[role] = {"provider": provider, "model": (choice.get("model") or "").strip() or PROVIDERS[provider]["default"]}
    DATA.mkdir(parents=True, exist_ok=True)
    FILE.write_text(json.dumps(current, indent=1), encoding="utf-8")
    return current


def describe() -> dict:
    """What the settings screen shows. Keys themselves never leave the server."""
    return {
        "providers": {name: {"label": p["label"], "models": p["models"], "default": p["default"], "key_hint": p["key_hint"],
                             "has_key": bool(key(name)), "key_from": "environment" if os.environ.get(p["env"]) else ("keychain" if HAS_KEYCHAIN else "server key file") if key(name) else None}
                      for name, p in PROVIDERS.items()},
        "roles": roles(), "role_labels": ROLES,
    }
