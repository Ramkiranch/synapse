import asyncio
import os
import sys
import tempfile
from pathlib import Path

import pytest

# Ensure src is importable
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

os.environ.setdefault("ANTHROPIC_API_KEY", "test-only")


@pytest.fixture
def isolated_db(monkeypatch):
    """Each test gets a fresh on-disk SQLite file."""
    tmp = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
    tmp.close()
    monkeypatch.setenv("DATABASE_URL", f"sqlite+aiosqlite:///{tmp.name}")
    # Reset cached settings + engine
    from synapse_api import db as db_module
    from synapse_api.settings import get_settings
    get_settings.cache_clear()
    new_settings = get_settings()
    db_module.engine = db_module.create_async_engine(new_settings.database_url, echo=False, future=True)
    db_module.SessionLocal = db_module.async_sessionmaker(
        db_module.engine, class_=db_module.AsyncSession, expire_on_commit=False
    )
    asyncio.get_event_loop().run_until_complete(db_module.init_db())
    yield tmp.name
    Path(tmp.name).unlink(missing_ok=True)
