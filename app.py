import os
import re

import mysql.connector
from dotenv import load_dotenv
from flask import Flask, redirect, render_template, request, url_for


load_dotenv()

app = Flask(__name__, template_folder=".")


def get_db_config():
    return {
        "host": os.getenv("MYSQL_HOST", "localhost"),
        "port": int(os.getenv("MYSQL_PORT", "3306")),
        "user": os.getenv("MYSQL_USER", "root"),
        "password": os.getenv("MYSQL_PASSWORD", ""),
        "database": os.getenv("MYSQL_DATABASE", "aparna_portfolio"),
    }


def get_db_connection():
    return mysql.connector.connect(**get_db_config())


def init_db():
    config = get_db_config()
    database = config.pop("database")

    with mysql.connector.connect(**config) as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                "CREATE DATABASE IF NOT EXISTS "
                f"`{database}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
            )

    with get_db_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                CREATE TABLE IF NOT EXISTS contact_messages (
                    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
                    name VARCHAR(100) NOT NULL,
                    email VARCHAR(255) NOT NULL,
                    message TEXT NOT NULL,
                    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    PRIMARY KEY (id)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """
            )


@app.cli.command("init-db")
def init_db_command():
    init_db()
    print("MySQL database and contact_messages table are ready.")


@app.route("/")
def index():
    status = request.args.get("status")
    if status not in {"success", "invalid", "error"}:
        status = None
    return render_template("index.html", contact_status=status)


@app.post("/contact")
def submit_contact():
    name = request.form.get("name", "").strip()
    email = request.form.get("email", "").strip()
    message = request.form.get("message", "").strip()

    valid_email = re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email)
    if (
        not 1 <= len(name) <= 100
        or not valid_email
        or len(email) > 255
        or not 1 <= len(message) <= 2000
    ):
        return redirect(url_for("index", status="invalid") + "#contact")

    try:
        with get_db_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    INSERT INTO contact_messages (name, email, message)
                    VALUES (%s, %s, %s)
                    """,
                    (name, email, message),
                )
                connection.commit()
    except mysql.connector.Error:
        app.logger.exception("Could not save contact message")
        return redirect(url_for("index", status="error") + "#contact")

    return redirect(url_for("index", status="success") + "#contact")


if __name__ == "__main__":
    app.run(
        host="0.0.0.0",
        port=int(os.getenv("PORT", "5000")),
        debug=os.getenv("FLASK_DEBUG", "0") == "1",
    )
