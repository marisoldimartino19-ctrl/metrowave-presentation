tailwind.config = {
  theme: {
    extend: {
      colors: {
        night: "#000000",
        abyss: "#000000",
        paper: "#FFFFFF",
        wred: "#1ED760" /* accento unico: verde Spotify (nome storico della classe) */,
        spotify: "#1ED760"
      },
      fontFamily: {
        display: ["Inter Tight", "Figtree", "system-ui", "sans-serif"],
        sans: ["Figtree", "system-ui", "sans-serif"],
        mono: ["Figtree", "system-ui", "sans-serif"] /* nessun monospace: 2 famiglie in tutto */
      }
    }
  }
};
