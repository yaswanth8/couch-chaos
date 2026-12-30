# Couch Chaos

A party game pack for one room. A laptop shows the TV screen, and 3 to 8 people play from their phones' browsers. Nobody installs anything on a phone.

| Game | What you do | Time |
|---|---|---|
| **Straight Face** | Tell the room a number, true or not. Everyone calls it. | About 6 min |
| **Low Ink** | Draw a secret thing with as little ink as you dare. Everyone guesses. | About 9 min |
| **Quick Hands** | Slap your matching tile before your rivals do. | About 4 min |

## Set up the laptop (once)

1. Install [Node.js](https://nodejs.org), the LTS version.
2. Open **Command Prompt** and run:

   ```
   git clone https://github.com/yaswanth8/couch-chaos.git
   cd couch-chaos
   npm install
   ```

   No Git? On GitHub choose **Code → Download ZIP**, unzip it, and open Command Prompt in that folder.

On Windows use Command Prompt, not PowerShell. PowerShell often blocks `npm` with "running scripts is disabled".

## Play

1. Connect the laptop to the TV, and put it on the same Wi-Fi as the phones.
2. Run `npm start`. The TV screen opens in your browser. Choose **Full screen** and **Sound on**.
3. If Windows asks about Node.js, **allow it on private networks**. Without this, phones can't connect.
4. Everyone scans the QR code and types a name. The first person in is the host and picks the games.

Keep the laptop plugged in and awake. On the TV screen, Space pauses and the right arrow skips ahead.

**Short of people?** Open a second Command Prompt in the same folder and run `npm run bots -- 3` for three computer players.

## If a phone can't open the page

- **Same Wi-Fi?** Guest networks and phones on mobile data can't reach the laptop.
- **Windows Firewall.** If you missed the question: Start → "Allow an app through Windows Firewall" → Change settings → tick **Private** for Node.js. Also check that Windows lists your Wi-Fi as a *private* network.
- **Wrong address.** Choose **Phone can't open it?** on the TV and try another address. VPNs and virtual machines add extra ones.
- **"Local network" question on the phone.** Say yes.

Phones may lock mid-game. Unlock, and you are back in your seat.

## Good to know

- Used questions and party points are saved in `data/`. Delete that folder to start fresh.
- `PORT=5000` changes the port (`set PORT=5000` first on Windows).

## Development

See [SPEC.md](SPEC.md) for the design and [PROGRESS.md](PROGRESS.md) for status.

```
npm run typecheck
npm test                 # 8 simulated phones against a real server
npm run test:browser     # the same games in real Chromium, needs Playwright
```
