import { useState } from "react";
import reactLogo from "./assets/react.svg";
import { invoke } from "@tauri-apps/api/core";
import "./App.css";

import Database from "@tauri-apps/plugin-sql";

function App() {
  // add numbers example
  const [x, setX] = useState("");
  const [y, setY] = useState("");
  const [result, setResult] = useState<number | null>(null);
  async function addNumbers() {
    setResult(
      await invoke<number>("add_numbers", { x: parseInt(x), y: parseInt(y) }),
    );
  }

  // calculate points example
  const [habitDifficulty, setHabitDifficulty] = useState("trivial");
  const [streakDays, setStreakDays] = useState("");
  const [pointsResult, setPointsResult] = useState<number | null>(null);
  async function calculate_points() {
    setPointsResult(
      await invoke<number>("calculate_points", {
        habitDifficulty: habitDifficulty,
        streakDaysEquivalent: parseInt(streakDays),
      }),
    );
  }

  // apply xp gain example
  const [newLevel, setNewLevel] = useState<number | null>(null);
  const [newXp, setNewXp] = useState<number | null>(null);

  const [categoryDifficulty, setCategoryDifficulty] = useState("easy");
  const [currentLevel, setCurrentLevel] = useState(1);
  const [currentXp, setCurrentXp] = useState(90);
  const [xpGained, setXpGained] = useState(20);
  const [base, setBase] = useState(100);
  const [growthRate, setGrowthRate] = useState(1.0);

  async function testApplyXpGain() {
    const [level, xp] = await invoke<[number, number]>("apply_xp_gain", {
      categoryDifficulty: categoryDifficulty,
      level: currentLevel,
      currentXp: currentXp,
      xpGained: xpGained,
      base: base,
      growthRate: growthRate,
    });
    setNewLevel(level);
    setNewXp(xp);
  }

  async function addCategory(
    name: string,
    difficulty: string,
    level: number,
    currentXp: number,
  ) {
    const habit_db = await Database.load("sqlite:habit_rpg.db");
    await habit_db.execute(
      "INSERT INTO category (id, name, difficulty, level, current_xp) VALUES (?, ?, ?, ?, ?)",
      [crypto.randomUUID(), name, difficulty, level, currentXp],
    );
  }

  async function listCategories() {
    const habit_db = await Database.load("sqlite:habit_rpg.db");
    const categories = await habit_db.select("SELECT * FROM category");
    console.log(categories);
  }

  async function testBadForeignKey() {
  const habit_db = await Database.load("sqlite:habit_rpg.db");
  try {
    await habit_db.execute(
      "INSERT INTO habit (id, category_id, name, schedule_type, weekly_target_count) VALUES (?, ?, ?, ?, ?)",
      [crypto.randomUUID(), "this-category-does-not-exist", "Bad Habit", "weekly_count", 3]
    );
    console.log("INSERT SUCCEEDED — this means foreign keys are NOT enforced!");
  } catch (err) {
    console.log("INSERT FAILED (good!):", err);
  }
}

async function testHabitCheck() {
  const habit_db = await Database.load("sqlite:habit_rpg.db");
  try {
    await habit_db.execute(
      "INSERT INTO habit (id, category_id, name, schedule_type, weekly_target_count) VALUES (?, ?, ?, ?, ?)",
      [crypto.randomUUID(), "13fbc61c-94e7-4d7c-ad3e-b938f52283c5", "bad_habit", "specific_days", null]
    );
    console.log("INSERT SUCCEEDED — this means check does not work!");
  } catch (err) {
    console.log("INSERT FAILED (good!):", err);
  }
}

  return (
    <main className="container">
      <h1>Welcome to Tauri + React</h1>

      <div className="row">
        <a href="https://vite.dev" target="_blank">
          <img src="/vite.svg" className="logo vite" alt="Vite logo" />
        </a>
        <a href="https://tauri.app" target="_blank">
          <img src="/tauri.svg" className="logo tauri" alt="Tauri logo" />
        </a>
        <a href="https://react.dev" target="_blank">
          <img src={reactLogo} className="logo react" alt="React logo" />
        </a>
      </div>
      <p>Click on the Tauri, Vite, and React logos to learn more.</p>

      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          addNumbers();
        }}
      >
        <input
          id="x-input"
          onChange={(e) => setX(e.currentTarget.value)}
          placeholder="Enter x..."
        />
        <input
          id="y-input"
          onChange={(e) => setY(e.currentTarget.value)}
          placeholder="Enter y..."
        />
        <button type="submit">Add Numbers</button>
      </form>
      <p>Result: {result !== null ? result : "-"}</p>

      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          calculate_points();
        }}
      >
        <select
          id="habit-difficulty"
          onChange={(e) => setHabitDifficulty(e.currentTarget.value)}
        >
          <option value="trivial">Trivial</option>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>
        <input
          id="streak-days"
          type="number"
          onChange={(e) => setStreakDays(e.currentTarget.value)}
          placeholder="Enter streak days..."
        />
        <button type="submit">Calculate Points</button>
      </form>
      <p>Result: {pointsResult !== null ? pointsResult : "-"}</p>
      <p>
        Debug: {habitDifficulty}, {streakDays}
      </p>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          testApplyXpGain();
        }}
      >
        <select
          id="category-difficulty"
          onChange={(e) => setCategoryDifficulty(e.currentTarget.value)}
        >
          <option value="easy">Easy</option>
          <option value="normal">Normal</option>
          <option value="hard">Hard</option>
        </select>
        <input
          id="current-level"
          type="number"
          onChange={(e) => setCurrentLevel(parseInt(e.currentTarget.value))}
          placeholder="Enter current level..."
        />
        <input
          id="current-xp"
          type="number"
          onChange={(e) => setCurrentXp(parseInt(e.currentTarget.value))}
          placeholder="Enter current XP..."
        />
        <input
          id="xp-gained"
          type="number"
          onChange={(e) => setXpGained(parseInt(e.currentTarget.value))}
          placeholder="Enter XP gained..."
        />
        <input
          id="base"
          type="number"
          onChange={(e) => setBase(parseInt(e.currentTarget.value))}
          placeholder="Enter base..."
        />
        <input
          id="growth-rate"
          type="number"
          step="0.01"
          onChange={(e) => setGrowthRate(parseFloat(e.currentTarget.value))}
          placeholder="Enter growth rate..."
        />
        <button type="submit">Apply XP Gain</button>
      </form>
      <p>New Level: {newLevel !== null ? newLevel : "-"}</p>
      <p>New XP: {newXp !== null ? newXp : "-"}</p>

      <div className="row">
        <button onClick={() => addCategory("Fitness", "normal", 1, 0)}>
          Add Test Category
        </button>
        <button onClick={() => listCategories()}>
          List Categories (check console)
        </button>
        <button onClick={() => testBadForeignKey()}>
          Test Bad Foreign Key (check console)
        </button>
        <button onClick={() => testHabitCheck()}>
          Test Habit Check (check console)
        </button>
      </div>
    </main>
  );
}

export default App;
