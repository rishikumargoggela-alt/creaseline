// CreaseLine Frontend Runtime Configuration
// Set API_BASE to your deployed backend URL when hosting on GitHub Pages.
// When running locally, defaults to http://127.0.0.1:8000.
window.CREASELINE_CONFIG = {
  API_BASE:
    window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
      ? "http://127.0.0.1:8000"
      : "https://creaseline-api.onrender.com",
};
