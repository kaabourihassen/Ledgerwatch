from fastapi import FastAPI

from analytics.main import app


def test_app_is_fastapi_with_title():
    assert isinstance(app, FastAPI)
    assert app.title == "LedgerWatch Analytics"
