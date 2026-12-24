# Attendance Tracker

A lightweight, mobile-friendly attendance tracker for students. Track each subject separately, monitor your overall attendance, and calculate how many classes you can miss or need to attend to reach your target.

## Features

- **Subject-wise tracking** — add, edit, and remove subjects.
- **Present and absent entries** — select a status and record 1–5 hours at a time.
- **Live attendance percentage** — see each subject's percentage and your overall attendance.
- **Attendance target calculator** — set a target percentage for every subject.
- **Missed-class guidance** — see how many hours you can miss while staying on target.
- **Recovery guidance** — when below target, see how many consecutive hours you need to attend.
- **Undo** — reverse the latest attendance entry for a subject.
- **Responsive interface** — designed for mobile and desktop screens.
- **Local storage** — your attendance data is saved in the current browser.

## How to Use

1. Open the tracker in your browser.
2. Select **Add subject** and enter the subject name and target attendance percentage.
3. Choose **Present** or **Absent**.
4. Select how many hours to record (1–5).
5. Review the updated percentage, target progress, and attendance guidance.
6. Use **Undo** to reverse the latest entry, or **Edit** to update subject details.

## Data and Privacy

Attendance records are stored in your browser using `localStorage`. The app does not require an account or send attendance records to a server. Your data is specific to the browser and device where you use the tracker.

**Important:** Clearing browser site data, changing browsers, or switching devices can remove or make your saved attendance records unavailable. This version does not include cloud sync or automatic backup.

## Run Locally

No build step or package installation is required.

1. Clone this repository:
   ```bash
   git clone https://github.com/piratekaz/Attendance.git
   ```
2. Open the project folder.
3. Open `index.html` in a modern browser.

You can also deploy the static site using GitHub Pages, Vercel, or another static hosting provider.

## Built With

- HTML
- CSS
- Vanilla JavaScript
- Browser Local Storage

## Search Topics

Student attendance tracker · attendance calculator · college attendance tracker · subject-wise attendance · attendance percentage calculator · attendance target calculator · class attendance tracker

## License

No license has been specified for this repository. Contact the repository owner before redistributing or reusing the project.
