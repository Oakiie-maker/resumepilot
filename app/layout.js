import "./globals.css";

export const metadata = {
  title: "ResumePilot",
  description: "Build and tailor a professional resume to any job description.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
