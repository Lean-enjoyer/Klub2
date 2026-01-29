const express = require("express");
const fs = require("fs");
const path = require("path");
const cors = require("cors");

const app = express();
const PORT = 5000;
const DATA_FILE = path.join(__dirname, "data.json");

app.use(cors());
app.use(express.json());

// Wczytaj dane z pliku
const loadData = () => {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const data = JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
      // Uzupełnij brakujące birthDate dla istniejących użytkowników
      if (data.users) {
        Object.keys(data.users).forEach(email => {
          if (!data.users[email].birthDate) {
            data.users[email].birthDate = "";
          }
        });
      }
      return data;
    }
  } catch (err) {
    console.error("Błąd wczytywania pliku:", err);
  }
  return {
    users: {
      "zawodnik@test.pl": {
        password: "Test1234",
        role: "user",
        firstName: "Jan",
        lastName: "Zawodnik",
        email: "zawodnik@test.pl",
        phone: "123456789",
        birthDate: "2005-05-15",
        group: "A",
        carnet_valid_to: "2026-03-31",
        carnet_group: "A",
        carnet_term: 3,
        carnet_price: 50
      },
      "trener@test.pl": {
        password: "Test1234",
        role: "trener",
        firstName: "Adam",
        lastName: "Trener",
        email: "trener@test.pl",
        phone: "987654321",
        birthDate: "1990-03-20",
        group: "Wszyscy",
        carnet_valid_to: "2026-12-31",
        carnet_group: "",
        carnet_term: 0,
        carnet_price: 0
      },
    },
    messages: {},
    news: [],
    trainings: {
      "A": ["Poniedziałek 18:00", "Środa 18:00", "Piątek 19:00"],
      "B": ["Wtorek 17:00", "Czwartek 17:00"],
      "C": ["Poniedziałek 19:00", "Środa 19:00"],
      "Zaawansowani": ["Poniedziałek 20:00", "Środa 20:00", "Piątek 20:00"]
    },
    trainingTypes: ["Kata", "Kumite", "Kihon", "Przygotowanie", "Siła", "Giętkość"],
    schedule: {
      // Format: { "groupName": { "YYYY-MM-DD": { hour, minute, type, attendees: [email], notes } } }
    },
    groups: {
      "A": [],
      "B": [],
      "C": [],
      "Zaawansowani": []
    },
    competitions: []
  };
};

// Zapisz dane do pliku
const saveData = (data) => {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error("Błąd zapisywania pliku:", err);
  }
};

// Endpoint: Pobierz wszystkie dane
app.get("/api/data", (req, res) => {
  const data = loadData();
  res.json(data);
});

// Endpoint: Zaktualizuj dane
app.post("/api/data", (req, res) => {
  const { users, messages, news, trainings, schedule, trainingTypes, groups, competitions } = req.body;
  const data = loadData();
  
  if (users !== undefined) data.users = users;
  if (messages !== undefined) data.messages = messages;
  if (news !== undefined) data.news = news;
  if (trainings !== undefined) data.trainings = trainings;
  if (schedule !== undefined) data.schedule = schedule;
  if (trainingTypes !== undefined) data.trainingTypes = trainingTypes;
  if (groups !== undefined) data.groups = groups;
  if (competitions !== undefined) data.competitions = competitions;
  
  saveData(data);
  res.json({ success: true });
});

// Endpoint: Login
app.post("/api/login", (req, res) => {
  const { email, password } = req.body;
  const data = loadData();
  const user = data.users[email];
  
  if (user && user.password === password) {
    res.json({
      success: true,
      user: {
        email,
        role: user.role,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        group: user.group,
        carnet_valid_to: user.carnet_valid_to,
        carnet_group: user.carnet_group || "",
        carnet_term: user.carnet_term || 0,
        carnet_price: user.carnet_price || 0
      }
    });
  } else {
    res.json({ success: false, message: "Błędny email lub hasło" });
  }
});

// Endpoint: Rejestracja
app.post("/api/register", (req, res) => {
  const { email, password, firstName, lastName, phone, birthDate, group, role } = req.body;
  const data = loadData();
  
  // Sprawdzenie czy email istnieje
  if (data.users[email]) {
    return res.json({ success: false, message: "Konto z tym emailem już istnieje" });
  }
  
  // Sprawdzenie czy numer telefonu jest unikalny
  const phoneExists = Object.values(data.users).some(u => u.phone === phone);
  if (phoneExists) {
    return res.json({ success: false, message: "Numer telefonu jest już przypisany do innego konta" });
  }
  
  // Walidacja hasła
  if (password.length < 8) {
    return res.json({ success: false, message: "Hasło musi mieć minimum 8 znaków" });
  }

  // Walidacja grupy dla zawodników
  if (role !== "trener" && (!group || !data.groups[group])) {
    return res.json({ success: false, message: "Musisz wybrać istniejącą grupę" });
  }
  
  // Dodaj nowego użytkownika
  data.users[email] = {
    password,
    role,
    firstName,
    lastName,
    email,
    phone,
    birthDate: birthDate || "",
    group: role === "trener" ? "Wszyscy" : group,
    carnet_valid_to: "2026-12-31",
    carnet_group: role === "trener" ? "" : group,
    carnet_term: 0,
    carnet_price: 0
  };
  
  // Dodaj zawodnika do grupy
  if (role !== "trener" && group && data.groups[group]) {
    if (!data.groups[group].includes(email)) {
      data.groups[group].push(email);
    }
  }
  
  saveData(data);
  
  res.json({
    success: true,
    user: {
      email,
      role,
      firstName,
      lastName,
      phone,
      birthDate: birthDate || "",
      group: data.users[email].group,
      carnet_valid_to: "2026-12-31",
      carnet_group: role === "trener" ? "" : group,
      carnet_term: 0,
      carnet_price: 0
    }
  });
});

// Endpoint: Zaktualizuj profil
app.post("/api/profile", (req, res) => {
  const { email, firstName, lastName, phone, birthDate } = req.body;
  const data = loadData();
  
  if (!data.users[email]) {
    return res.json({ success: false, message: "Użytkownik nie znaleziony" });
  }
  
  const currentUser = data.users[email];
  
  // Sprawdzenie czy nowy numer jest unikalny (pomijając aktualny)
  if (phone !== currentUser.phone) {
    const phoneExists = Object.values(data.users).some((u) => u.phone === phone && u.email !== email);
    if (phoneExists) {
      return res.json({ success: false, message: "Numer telefonu jest już używany" });
    }
  }
  
  data.users[email].firstName = firstName;
  data.users[email].lastName = lastName;
  data.users[email].phone = phone;
  data.users[email].birthDate = birthDate || "";
  
  saveData(data);
  
  res.json({ success: true });
});

app.listen(PORT, () => {
  console.log(`🚀 Serwer uruchomiony na http://localhost:${PORT}`);
});
