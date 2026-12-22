"""`python -m app.cli seed`, `seed --size 500` and `empty`. Migrations run first, so these work on a new database."""

import argparse
import sys

from . import config, db, sample_data


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="accountable", description="Reset or empty Accountable's data.")
    commands = parser.add_subparsers(dest="command", required=True)
    seed = commands.add_parser("seed", help="Replace everything with the sample data")
    seed.add_argument("--size", type=int, default=None, help="About this many of each record, for the speed run")
    commands.add_parser("empty", help="Delete every record")
    args = parser.parse_args(argv)

    engine = db.make_engine(config.database_url())
    db.upgrade(engine)
    if args.command == "seed":
        counts = sample_data.seed(engine, size=args.size)
        print(
            f"Sample data added: {counts['organizations']} organizations, {counts['contacts']} contacts, "
            f"{counts['deals']} deals and {counts['activities']} activities. Refresh the page to see it."
        )
    else:
        sample_data.empty(engine)
        print("Every record was deleted. Refresh the page to start with your own data.")
    engine.dispose()
    return 0


if __name__ == "__main__":
    sys.exit(main())
