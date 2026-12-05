import os
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Use TEST_DATABASE_URL if provided (e.g. PostgreSQL 16), otherwise isolated SQLite DB
TEST_DB_URL = os.environ.get("TEST_DATABASE_URL", "sqlite:///./test_creaseline.db")
os.environ["DATABASE_URL"] = TEST_DB_URL
os.environ["ENABLE_SCHEDULER"] = "false"
os.environ["OPENCRICKET_API_KEY"] = ""

from app.database.session import get_db
from app.main import app
from app.models import Base


@pytest.fixture()
def db_session():
    connect_args = {"check_same_thread": False} if TEST_DB_URL.startswith("sqlite") else {}
    engine = create_engine(TEST_DB_URL, connect_args=connect_args)
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)
    session = TestingSession()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


@pytest.fixture()
def client(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as tc:
        yield tc
    app.dependency_overrides.clear()
