import React from "react";
import "../styles/Home.css";

// Marketing-style landing page content.
const Home = () => {
  return (
    <div className="home-container">
      <div className="hero-section">
        <h1>Welcome to Colab Whiteboard</h1>
        <p>Collaborate in real-time on digital whiteboards with your team</p>
        <button className="cta-button">Get Started</button>
      </div>

      <section className="features-section">
        <h2>Features</h2>
        <div className="features-grid">
          <div className="feature-card">
            <h3>Real-time Collaboration</h3>
            <p>Work together seamlessly with instant synchronization</p>
          </div>
          <div className="feature-card">
            <h3>Drawing Tools</h3>
            <p>Powerful drawing and shape tools for your ideas</p>
          </div>
          <div className="feature-card">
            <h3>Easy Sharing</h3>
            <p>Share boards with teams and manage permissions</p>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Home;
