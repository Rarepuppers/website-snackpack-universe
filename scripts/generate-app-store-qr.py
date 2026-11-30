"""Generate a website download QR code for an App Store listing.

Usage: python scripts/generate-app-store-qr.py <file-slug> <apple-id> <store-slug>
Example: python scripts/generate-app-store-qr.py snack-haul-ios 6839986643 snack-haul-truck-driving-game
The URL matches the listing's trackViewUrl from https://itunes.apple.com/lookup?id=<apple-id>.
"""

import argparse
from pathlib import Path
import re


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("file_slug", help="QR file slug, such as snack-haul-ios")
    parser.add_argument("apple_id", help="Numeric App Store ID")
    parser.add_argument("store_slug", help="Name slug in the App Store URL")
    args = parser.parse_args()

    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", args.file_slug):
        parser.error("file_slug must use lowercase letters, digits and hyphens")
    if not re.fullmatch(r"\d{6,12}", args.apple_id):
        parser.error("apple_id must be the numeric App Store ID")
    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", args.store_slug):
        parser.error("store_slug must use lowercase letters, digits and hyphens")

    import qrcode

    url = f"https://apps.apple.com/us/app/{args.store_slug}/id{args.apple_id}"
    target = Path(__file__).resolve().parents[1] / "assets" / "qrcodes" / f"qr-code-{args.file_slug}.png"
    target.parent.mkdir(parents=True, exist_ok=True)

    code = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, box_size=10, border=4)
    code.add_data(url)
    code.make_image(fill_color="black", back_color="white").save(target)
    print(f"{target}\n{url}")


if __name__ == "__main__":
    main()
