# 
# OBI PIPWISE

Independent OBI trading analysis and journal platform.

## Features

- TradingView XAUUSD chart integration
- Screenshot upload and preview
- Trading journal
- Win-rate and performance dashboard
- Premium membership interface
- KVB payment submission interface
- Optional Supabase authentication and database
- Installable Progressive Web App

## Project structure

- index.html — Main application
- styles.css — User interface
- app.js — Application logic
- config.js — Public configuration
- manifest.webmanifest — PWA settings
- sw.js — Service worker
- supabase/schema.sql — Database schema

## Setup

1. Create a Supabase project.
2. Run `supabase/schema.sql` in its SQL Editor.
3. Add the Supabase project URL and public anon key to `config.js`.
4. Deploy the website using GitHub Pages.
5. Open the website on Android Chrome.
6. Select Install app or Add to Home screen.

## Important

AI screenshot analysis requires a secure backend.
Payment verification requires an authorized administrator.
The journal currently supports local browser storage.

This application does not execute trades.
Trading statistics are based on manually entered records.
