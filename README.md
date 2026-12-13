# Study Tracker

A small application for organising study work: **courses** group **tasks**, and each task has a status (`todo`, `doing`, `done`).

The stack:

- `client/`: React (Vite, React Router), served by **nginx**
- `server/`: Express 5 API with Mongoose, one router per resource and one central error handler
- `mongo`: the official MongoDB image, with authentication and a named volume

Everything starts with one Docker Compose command.

> Work in progress: setup instructions follow below as the project grows.
