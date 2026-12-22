# Trading Journal and Performance Analytics

A web app for reviewing closed futures trades. It compares results after fees and shows how outcomes vary by strategy, mindset and adherence to a trading plan.

![Cumulative net profit across 26 fictional trades. The sample ends at 1,494 dollars with a maximum drawdown of 220 dollars.](sample-results.svg)

## Explore the demo

1. Open the **Sample journal**. Switch between cumulative and daily results.
2. Select **10 December** on the calendar. The two losses of $156 and $64 add up to the $220 drop shown in the chart.
3. Open **Insights** to compare trades marked Followed and Broken. The table shows the size of each group alongside its average.
4. In **Trade log**, filter by strategy or direction and export the selection as a CSV.

The sample contains 26 fictional trades. Use practice entries for the public demo. The app does not connect to a broker or send orders.

## How the application works

The two versions share the same interface and calculations. They differ in where they store records.

| Component | Where to look | What it does |
| --- | --- | --- |
| Interface | [HTML](docs/index.html), [CSS](docs/style.css), [JavaScript](docs/app.js) | Records trades and updates the dashboard. |
| Calculations | [analytics.js](docs/analytics.js) | Computes net results, win rate, profit factor and closed-trade drawdown. |
| Charts | [charts.js](docs/charts.js) | Draws the profit curve and daily bars with SVG. |
| GitHub Pages demo | [storage.js](docs/storage.js) | Uses IndexedDB in the visitor’s browser. Records stay on that device and can be lost when site data is cleared. |
| Local server | [server.py](server.py), [SQLite adapter](sqlite-storage.js) and [schema](schema.sql) | Validates input and saves each journal to a local SQLite database. |

## Run the Python version

With Python 3.10 or newer installed, open a terminal in the folder containing `server.py`. On Windows, run `py -3 server.py`. On macOS or Linux, run `python3 server.py`.

The application opens at [127.0.0.1:8765](http://127.0.0.1:8765/). Press Ctrl+C in the terminal to stop it. The local version uses only the Python standard library. Keep `journal.sqlite3` and any exports private. Browser and SQLite journals are independent.

## Check the calculations

A fictional long position moves from 100 to 105 with two contracts worth $10 per point each. Its gross result is $100. After $4 in total fees, the journal records $96. A short position with the same prices and costs returns −$104.

To run the database tests, use `python -m unittest -v test_server` or `py -3 -m unittest -v test_server` on Windows. The optional JavaScript tests use `node --test test_analytics.js` with Node.js 18 or later.

## Scope

Each record has a single entry and exit. The chart reflects closed trades only. USD and INR journals remain separate. The project describes past results and does not forecast returns.

[Calculation reference from CME Group](https://www.cmegroup.com/education/courses/introduction-to-futures/calculating-futures-contract-profit-or-loss)

