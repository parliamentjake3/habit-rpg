use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
enum HabitDifficulty {
    Trivial,
    Easy,
    Medium,
    Hard,
}

impl HabitDifficulty {
    fn multiplier(&self) -> u32 {
        match self {
            HabitDifficulty::Trivial => 1,
            HabitDifficulty::Easy => 2,
            HabitDifficulty::Medium => 4,
            HabitDifficulty::Hard => 8,
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
enum CategoryDifficulty {
    Easy,
    Normal,
    Hard,
}

impl CategoryDifficulty {
    fn default_curve(&self) -> (u32, f64) {
        match self {
            CategoryDifficulty::Easy => (100, 1.0),
            CategoryDifficulty::Normal => (100, 1.15),
            CategoryDifficulty::Hard => (100, 1.10),
        }
    }
}

#[tauri::command]
fn add_numbers(x: i32, y: i32) -> i32 {
    x + y
}

// Calculates the points earned for a habit based on its difficulty and the user's streak days equivalent. The formula is:
// points = base_points * difficulty_multiplier * streak_multiplier
#[tauri::command]
fn calculate_points(habit_difficulty: HabitDifficulty, streak_days_equivalent: u32) -> u32 {
    let streak_multiplier = 1.0 + (streak_days_equivalent as f64 * 0.02).min(0.5);
    let raw = 1.0 * habit_difficulty.multiplier() as f64 * streak_multiplier;
    raw.round() as u32
}

// Calculates the XP required to reach the next level based on the category difficulty, current level, base XP, and growth rate. The formula is:
// For Easy: XP = base * current_level
// For Normal and Hard: XP = base * growth_rate ^ current_level
#[tauri::command]
fn xp_to_next_level(
    category_difficulty: CategoryDifficulty,
    current_level: u32,
    base: u32,
    growth_rate: f64,
) -> u32 {
    if category_difficulty == CategoryDifficulty::Easy {
        base * current_level
    } else {
        (base as f64 * growth_rate.powi(current_level as i32)).round() as u32
    }
}

// Calculates the XP required to reach the next level based on the category difficulty and current level, using the default base and growth rate for that difficulty. The formula is:
// For Easy: XP = base * current_level
// For Normal and Hard: XP = base * growth_rate ^ current_level
#[tauri::command]
fn xp_to_next_level_default(category_difficulty: CategoryDifficulty, current_level: u32) -> u32 {
    let (base, growth_rate) = category_difficulty.default_curve();
    xp_to_next_level(category_difficulty, current_level, base, growth_rate)
}

// Applies XP gain to the current level and XP, returning the new level and remaining XP.
#[tauri::command]
fn apply_xp_gain(
    category_difficulty: CategoryDifficulty,
    mut level: u32,
    current_xp: u32,
    xp_gained: u32,
    base: u32,
    growth_rate: f64,
) -> (u32, u32) {
    let mut current_xp = current_xp + xp_gained;

    while current_xp >= xp_to_next_level(category_difficulty, level, base, growth_rate) {
        let xp_needed = xp_to_next_level(category_difficulty, level, base, growth_rate);
        current_xp -= xp_needed;
        level += 1;
    }

    (level, current_xp)
}

// Entry point for the Tauri application.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_sql::Builder::new()
            .add_migrations(
                "sqlite:habit_rpg.db",
                vec![tauri_plugin_sql::Migration {
                    version: 1,
                    description: "create_initial_tables",
                    sql:"
                        CREATE TABLE category (
                            id TEXT PRIMARY KEY,
                            name TEXT NOT NULL,
                            difficulty TEXT NOT NULL,
                            level INTEGER NOT NULL DEFAULT 1,
                            current_xp INTEGER NOT NULL DEFAULT 0
                        );
                    ",
                    kind: tauri_plugin_sql::MigrationKind::Up,
                },
                tauri_plugin_sql::Migration {
                    version: 2,
                    description: "create_habit_table",
                    sql:"
                        PRAGMA foreign_keys = ON;
                        ALTER TABLE category ADD COLUMN icon TEXT;
                        ALTER TABLE category ADD COLUMN color TEXT;
                        ALTER TABLE category ADD COLUMN xp_to_next_level_base INTEGER NOT NULL DEFAULT 100;
                        ALTER TABLE category ADD COLUMN growth_rate REAL NOT NULL DEFAULT 1.15;
                        ALTER TABLE category ADD COLUMN created_at TEXT NOT NULL DEFAULT '';
                        CREATE TABLE character (
                            id TEXT PRIMARY KEY,
                            name TEXT NOT NULL,
                            overall_level INTEGER NOT NULL DEFAULT 0,
                            total_xp INTEGER NOT NULL DEFAULT 0,
                            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                        );
                        CREATE TABLE habit (
                            id TEXT PRIMARY KEY,
                            category_id TEXT REFERENCES category(id) ON DELETE CASCADE,
                            name TEXT NOT NULL,
                            base_points INTEGER NOT NULL DEFAULT 1,
                            difficulty TEXT NOT NULL DEFAULT 'trivial' CHECK (difficulty IN ('trivial', 'easy', 'medium', 'hard')),
                            schedule_type TEXT NOT NULL CHECK (schedule_type IN ('specific_days', 'weekly_count')),
                            scheduled_days TEXT,
                            weekly_target_count INTEGER,
                            current_streak INTEGER NOT NULL DEFAULT 0,
                            longest_streak INTEGER NOT NULL DEFAULT 0,
                            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                            CHECK (
                                (
                                    schedule_type = 'specific_days'
                                    AND scheduled_days IS NOT NULL
                                    AND weekly_target_count IS NULL
                                )
                                OR
                                (
                                    schedule_type = 'weekly_count'
                                    AND weekly_target_count IS NOT NULL
                                    AND weekly_target_count > 0
                                    AND scheduled_days IS NULL
                                )
                            )
                        );
                        CREATE TABLE habit_log (
                            id TEXT PRIMARY KEY,
                            habit_id TEXT REFERENCES habit(id) ON DELETE CASCADE,
                            completed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                            points_awarded INTEGER NOT NULL,
                            streak_at_completion INTEGER NOT NULL
                        );

                    ",
                    kind: tauri_plugin_sql::MigrationKind::Up,
                }],
            )
            .build()
        )
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            add_numbers,
            calculate_points,
            xp_to_next_level,
            xp_to_next_level_default,
            apply_xp_gain
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
