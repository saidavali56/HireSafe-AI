import os
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError

# Load environment variables from backend/.env
BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

DATABASE_URL = os.getenv("DATABASE_URL")

if not DATABASE_URL:
    print("ERROR: DATABASE_URL is missing from backend/.env")
    raise SystemExit(1)

try:
    engine = create_engine(
        DATABASE_URL,
        pool_pre_ping=True,
        connect_args={"connect_timeout": 10}
    )

    with engine.connect() as connection:
        result = connection.execute(
            text("SELECT current_database(), current_user, version()")
        )

        database_name, username, version = result.fetchone()

        print("\nPOSTGRESQL CONNECTION SUCCESSFUL!")
        print("----------------------------------")
        print(f"Database: {database_name}")
        print(f"User: {username}")
        print(f"PostgreSQL: {version.split(',')[0]}")
        print("----------------------------------")
        print("HireSafe AI can now communicate with PostgreSQL.")

    engine.dispose()

except SQLAlchemyError as error:
    print("\nPOSTGRESQL CONNECTION FAILED!")
    print("Check your DATABASE_URL, password, port and database.")
    print(f"Error: {error.__class__.__name__}")