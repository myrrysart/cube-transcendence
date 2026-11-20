*This project has been created as part of the 42 curriculum by achowdhu, [login2], [login3], [login4].*[cite: 31]

# ft_transcendence

## 1. Description
A real-time multiplayer web application featuring an authoritative game engine, live chat, and a custom design system.[cite: 31]

## 2. Instructions
**Prerequisites:** Docker, Node.js (for local development).[cite: 31]
**Setup:** Copy `.env.example` to `.env` in both `/frontend` and `/backend`.[cite: 31]
**Run:** Execute `docker compose up --build` at the repository root to deploy the containerized application via a single command.[cite: 12, 31]

## 3. Resources
* [React Documentation](https://react.dev/)
* [NestJS / Go Documentation]
* **AI Usage:** AI was utilized as an interactive tutor for Docker configuration debugging and to scaffold boilerplate Tailwind CSS components.[cite: 31]

## 4. Team Information
* **achowdhu:** Technical Lead / Developer[cite: 32]
* **[login2]:** Product Owner / Developer[cite: 32]
* **[login3]:** Project Manager / Developer[cite: 32]
* **[login4]:** Developer[cite: 32]
*See [docs/TEAM.md](./docs/TEAM.md) for a full breakdown of responsibilities and task ownership.*[cite: 32]

## 5. Project Management
We utilize GitHub Issues for our backlog and conduct bi-weekly syncs over Discord.[cite: 32]

## 6. Technical Stack
* **Frontend:** React, TypeScript, Vite, Tailwind CSS v4.[cite: 32]
* **Backend:** [NestJS / Go], TypeScript/Golang.[cite: 32]
* **Database & ORM:** PostgreSQL accessed via Prisma/GORM.[cite: 32]
*See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) for rationale and major library details.*[cite: 32]

## 7. Database Schema
The schema consists of a `User` model with salted credentials, self-referential relations for friends, and game statistic tracking.[cite: 32]
*See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) for the detailed entity-relationship diagram and key fields.*[cite: 32]

## 8. Features List
* Real-time authoritative Pong gameplay.[cite: 32]
* Secure user authentication and profile management.[cite: 32]
* Live WebSocket chat and user status tracking.[cite: 32]

## 9. Modules
1. **Web:** Frontend + backend frameworks (2 pts)[cite: 16, 32]
2. **Web:** Real-time features (2 pts)[cite: 16, 32]
3. **Web:** User interaction (2 pts)[cite: 16, 32]
4. **Web:** ORM (1 pt)[cite: 16, 32]
5. **Web:** Design system (1 pt)[cite: 16, 32]
6. **Gaming:** Web-based game (2 pts)[cite: 20, 32]
7. **Gaming:** Remote players (2 pts)[cite: 20, 32]
8. **Gaming:** Tournament system (1 pt)[cite: 21, 32]
9. **User Mgmt:** Standard user management (2 pts)[cite: 18, 32]
10. **User Mgmt:** Game statistics (1 pt)[cite: 18, 32]
*See [docs/MODULES.md](./docs/MODULES.md) for complete point calculations, implementation methods, and custom module justifications.*[cite: 32]

## 10. Individual Contributions
* **achowdhu:** Established the React/Vite frontend architecture, configured Tailwind CSS, built the HTML5 Canvas game rendering engine, and containerized the application.[cite: 32, 33]
* **[login2]:** [Detailed contribution, including challenges and solutions][cite: 33]
* **[login3]:** [Detailed contribution, including challenges and solutions][cite: 33]
* **[login4]:** [Detailed contribution, including challenges and solutions][cite: 33]
