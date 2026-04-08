import React from "react";
import ReactDOM from "react-dom/client";
import "./styles/shared.css";
import App from "./App";

// Bootstraps the React application into the root DOM node.
const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
