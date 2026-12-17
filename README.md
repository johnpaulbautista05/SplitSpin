# SplitSpin 💸🎡

**Split bills, calculate tips, and spin to decide who pays—no login required.**

SplitSpin is a free, offline-ready group expense splitter, quick bill calculator, and decision wheel built for friends, roommates, and group trips in the Philippines. Everything runs right in your browser with automatic local saving.

---

## ✨ Features

- **Group Expense Splitter (`₱`)**
  - Add group members and optionally save their **GCash, Maya, or Bank Transfer** details.
  - Preserves your full chronological expense history and calculates the simplest **"Who Owes Whom"** settlement plan.
  - **Mark as Paid** modal supporting both partial and full payments, with a dedicated **Paid / Settled History** section.
  - **Export Summary (SOA):** Copy a clean Statement of Account to your clipboard, download it as a `.txt` file, or **Print / Save as PDF**.

- **Quick Bill Calculator**
  - Built-in, touch-friendly **on-screen numpad** for entering subtotals.
  - Quick toggles for **10% Service Charge** (plus 0% and 5%) and optional tips.
  - One-tap **Send to Expense Splitter** to pre-fill your expense form.

- **"Who Pays?" Decision Wheel**
  - Interactive animated spinning wheel synced with your group members.
  - Preset prompts (*"Who pays for iced coffee?"*, *"Who books the Grab?"*, etc.) and a quick action to send the winner straight to the Expense Splitter.

- **Offline-Ready & Private**
  - Zero login, zero database—all data stays on your device via `localStorage`.
  - **JSON Backup & Restore** to safely export, archive, or transfer your trip data.
  - **Light / Dark mode** toggle that adapts the entire UI and spinning wheel.
  - Installable as a **Progressive Web App (PWA)** for offline mobile use.

---

## 🚀 How to Use

1. **Add Your Group:** Enter everyone's names in the top bar (and optionally tap the edit icon to add GCash/Maya numbers).
2. **Track Expenses:** Use the **Quick Bill Calculator** if needed, or add expenses directly in the **Expense Splitter** tab.
3. **Spin to Decide:** Need to pick who grabs the coffee or pays the Uber? Head to the **Decision Wheel** tab and spin.
4. **Settle Up:** Check **Who Owes Whom**, tap **Mark as Paid** as friends pay you back, or tap **Export Summary (SOA)** to send a full breakdown into your group chat.

> **Tip:** Click **Load Sample Trip Data** on your first visit to see how everything works right away.

---

## 🛠️ Running Locally

```bash
npm install --legacy-peer-deps
npm run dev
