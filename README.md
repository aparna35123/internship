# Aparna Portfolio

A responsive personal portfolio with a Flask backend and MySQL contact-message storage.

## Setup

1. Create and activate a virtual environment:
   ```powershell
   py -m venv .venv
   .\.venv\Scripts\Activate.ps1
   ```
2. Install dependencies:
   ```powershell
   pip install -r requirements.txt
   ```
3. Copy `.env.example` to `.env` and update the MySQL credentials.
4. Create the database and table:
   ```powershell
   flask --app app init-db
   ```
5. Run the application:
   ```powershell
   flask --app app run --debug
   ```
6. Open `http://localhost:5000`.

The contact form saves records to the `contact_messages` table in the `aparna_portfolio` database.
