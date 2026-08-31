-- =====================================================================
--  SprintLens — Complete Database (schema + sample data)
--  Built from the ER diagram in the Design chapter.
--
--  This single file is everything: it drops and recreates the
--  `sprint_risk_db` database, creates every table, and loads working
--  sample data (including login-ready demo accounts). Import it once and
--  the app is ready to run.
--
--  Import from the command line:
--      "C:/xampp/mysql/bin/mysql.exe" -u root < database/schema.sql
--  Or in phpMyAdmin:  Import tab  ->  choose this file  ->  Go
-- =====================================================================

DROP DATABASE IF EXISTS sprint_risk_db;
CREATE DATABASE sprint_risk_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE sprint_risk_db;

-- ---------------------------------------------------------------- USER
CREATE TABLE user (
    user_id       INT AUTO_INCREMENT PRIMARY KEY,
    name          VARCHAR(120)  NOT NULL,
    email         VARCHAR(160)  NOT NULL UNIQUE,
    password_hash VARCHAR(255)  NOT NULL,
    role          ENUM('Admin','ProjectManager','Developer') NOT NULL DEFAULT 'Developer',
    status        ENUM('active','inactive') NOT NULL DEFAULT 'active',
    -- developer-specific
    skills            VARCHAR(255) NULL,        -- comma separated, e.g. "python,react,sql"
    capacity_points   DECIMAL(6,2) NOT NULL DEFAULT 20,
    availability      DECIMAL(4,2) NOT NULL DEFAULT 1.00,  -- 0.00 - 1.00
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------------- TEAM
CREATE TABLE team (
    team_id   INT AUTO_INCREMENT PRIMARY KEY,
    name      VARCHAR(120) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE team_member (          -- Team 1..* Developer (aggregation)
    team_id INT NOT NULL,
    user_id INT NOT NULL,
    PRIMARY KEY (team_id, user_id),
    FOREIGN KEY (team_id) REFERENCES team(team_id)  ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES user(user_id)  ON DELETE CASCADE
);

-- ------------------------------------------------------------- PROJECT
CREATE TABLE project (
    project_id  INT AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(160) NOT NULL,
    description TEXT,
    start_date  DATE,
    end_date    DATE,
    manager_id  INT NULL,           -- User (ProjectManager) manages Project
    team_id     INT NULL,           -- Project assigned to Team
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (manager_id) REFERENCES user(user_id) ON DELETE SET NULL,
    FOREIGN KEY (team_id)    REFERENCES team(team_id) ON DELETE SET NULL
);

-- -------------------------------------------------------------- SPRINT
CREATE TABLE sprint (
    sprint_id      INT AUTO_INCREMENT PRIMARY KEY,
    project_id     INT NOT NULL,
    name           VARCHAR(160) NOT NULL,
    start_date     DATE,
    end_date       DATE,
    planned_points DECIMAL(7,2) DEFAULT 0,
    status         ENUM('planned','active','completed') DEFAULT 'planned',
    created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES project(project_id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------- TASK
CREATE TABLE task (
    task_id        INT AUTO_INCREMENT PRIMARY KEY,
    sprint_id      INT NULL,
    project_id     INT NOT NULL,
    title          VARCHAR(200) NOT NULL,
    description    TEXT,
    type           ENUM('Bug','Story','Task','Improvement','Sub-task','New Feature') DEFAULT 'Task',
    story_points   DECIMAL(5,2) DEFAULT 0,
    status         ENUM('todo','in_progress','done','blocked') DEFAULT 'todo',
    assignee_id    INT NULL,
    required_skills VARCHAR(255) NULL,
    -- AI outputs
    priority_level ENUM('Low','Medium','High') NULL,
    priority_score DECIMAL(5,3) NULL,
    priority_explanation TEXT NULL,
    created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (sprint_id)   REFERENCES sprint(sprint_id)  ON DELETE SET NULL,
    FOREIGN KEY (project_id)  REFERENCES project(project_id) ON DELETE CASCADE,
    FOREIGN KEY (assignee_id) REFERENCES user(user_id)      ON DELETE SET NULL
);

-- ----------------------------------------------------- RISK PREDICTION
CREATE TABLE risk_prediction (
    prediction_id INT AUTO_INCREMENT PRIMARY KEY,
    sprint_id     INT NOT NULL,
    risk_score    DECIMAL(5,3) NOT NULL,      -- 0.000 - 1.000
    risk_level    ENUM('Low','Medium','High') NOT NULL,
    prediction    ENUM('at-risk','on-track')  NOT NULL,
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sprint_id) REFERENCES sprint(sprint_id) ON DELETE CASCADE
);

-- --------------------------------------------------------- EXPLANATION
CREATE TABLE explanation (                    -- RiskPrediction 1..1 Explanation
    explanation_id INT AUTO_INCREMENT PRIMARY KEY,
    prediction_id  INT NOT NULL,
    summary_text   TEXT,
    top_factors    JSON,                      -- [{feature,label,value,impact,direction}]
    created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (prediction_id) REFERENCES risk_prediction(prediction_id) ON DELETE CASCADE
);

-- ------------------------------------------------------ ASSIGNMENT LOG
CREATE TABLE assignment (                     -- association class Task <-> Developer
    assignment_id INT AUTO_INCREMENT PRIMARY KEY,
    task_id       INT NOT NULL,
    user_id       INT NOT NULL,
    match_score   DECIMAL(5,3),
    explanation   TEXT,
    suggested_by  ENUM('ai','manual') DEFAULT 'ai',
    approved      BOOLEAN DEFAULT FALSE,
    assigned_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (task_id) REFERENCES task(task_id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES user(user_id) ON DELETE CASCADE
);

-- ----------------------------------------------------- WORKLOAD REPORT
CREATE TABLE workload_report (
    report_id     INT AUTO_INCREMENT PRIMARY KEY,
    team_id       INT NULL,
    sprint_id     INT NULL,
    generated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    imbalance_score DECIMAL(5,3),
    load_per_developer JSON,                  -- [{developer_id,name,utilisation,level}]
    alerts        JSON,
    FOREIGN KEY (team_id)   REFERENCES team(team_id)     ON DELETE SET NULL,
    FOREIGN KEY (sprint_id) REFERENCES sprint(sprint_id) ON DELETE SET NULL
);

-- ------------------------------------------------- DEV SPRINT HISTORY
-- feeds the burnout / workload trend analysis
CREATE TABLE developer_sprint_stat (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    user_id         INT NOT NULL,
    sprint_id       INT NOT NULL,
    assigned_points DECIMAL(7,2) DEFAULT 0,
    completed_points DECIMAL(7,2) DEFAULT 0,
    task_count      INT DEFAULT 0,
    utilisation     DECIMAL(5,3) DEFAULT 0,
    overtime_hours  DECIMAL(5,1) DEFAULT 0,
    UNIQUE KEY uq_user_sprint (user_id, sprint_id),
    FOREIGN KEY (user_id)   REFERENCES user(user_id)     ON DELETE CASCADE,
    FOREIGN KEY (sprint_id) REFERENCES sprint(sprint_id) ON DELETE CASCADE
);

-- ------------------------------------------------------- SAMPLE DATA
-- The password for every seed account below is:  password123
-- The password_hash values are real bcrypt hashes of that password, so the
-- accounts can log in immediately after this file is imported — no extra
-- seeding step is required.
INSERT INTO user (name,email,password_hash,role,skills,capacity_points,availability) VALUES
('Admin User','admin@demo.com','$2a$10$pOrYpfHnlDnmenOFaaPPUeelou5Jbou4568rtaihxTZ/txLcFNLtK','Admin',NULL,0,1.00),
('Sethmini P.','pm@demo.com','$2a$10$pOrYpfHnlDnmenOFaaPPUeelou5Jbou4568rtaihxTZ/txLcFNLtK','ProjectManager',NULL,0,1.00),
('Nimal Perera','nimal@demo.com','$2a$10$pOrYpfHnlDnmenOFaaPPUeelou5Jbou4568rtaihxTZ/txLcFNLtK','Developer','python,api,sql',20,1.00),
('Kamal Silva','kamal@demo.com','$2a$10$pOrYpfHnlDnmenOFaaPPUeelou5Jbou4568rtaihxTZ/txLcFNLtK','Developer','react,css',20,0.60),
('Sunil Fernando','sunil@demo.com','$2a$10$pOrYpfHnlDnmenOFaaPPUeelou5Jbou4568rtaihxTZ/txLcFNLtK','Developer','python,react,sql',25,1.00),
('Amara Jay','amara@demo.com','$2a$10$pOrYpfHnlDnmenOFaaPPUeelou5Jbou4568rtaihxTZ/txLcFNLtK','Developer','java,api',18,0.90);

INSERT INTO team (name) VALUES ('Core Delivery Team');
INSERT INTO team_member (team_id,user_id) VALUES (1,3),(1,4),(1,5),(1,6);

INSERT INTO project (name,description,start_date,end_date,manager_id,team_id) VALUES
('AICBT Platform','Agile delivery platform with AI risk prediction','2026-06-20','2026-08-05',2,1);

INSERT INTO sprint (project_id,name,start_date,end_date,planned_points,status) VALUES
(1,'Q3 Sprint 1','2026-06-20','2026-07-03',34,'completed'),
(1,'Q3 Sprint 2','2026-07-04','2026-07-17',42,'active');

INSERT INTO task (sprint_id,project_id,title,type,story_points,status,assignee_id,required_skills) VALUES
(2,1,'Payment gateway integration','Bug',13,'in_progress',3,'python,api'),
(2,1,'User login page','Story',5,'done',4,'react,css'),
(2,1,'Dashboard chart widget','Story',8,'todo',4,'react,css'),
(2,1,'Fix session timeout bug','Bug',3,'todo',3,'python,sql'),
(2,1,'Export report to PDF','Task',5,'todo',NULL,'python'),
(2,1,'Database migration script','Task',8,'todo',NULL,'sql');

INSERT INTO developer_sprint_stat (user_id,sprint_id,assigned_points,completed_points,task_count,utilisation,overtime_hours) VALUES
(3,1,24,20,6,1.20,9),(3,2,26,18,5,1.30,12),
(4,1,10,10,3,0.83,0),(4,2,13,11,3,1.08,2),
(5,1,18,18,4,0.72,0),(5,2,20,19,4,0.80,1),
(6,1,15,14,4,0.93,3),(6,2,16,13,4,0.99,4);
