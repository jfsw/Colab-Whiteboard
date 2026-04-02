import React, { useState, useEffect } from "react";
import "../styles/Boards.css";

const Boards = () => {
  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Fetch boards from API
    setLoading(false);
  }, []);

  if (loading) return <div className="boards-container">Loading boards...</div>;
  if (error) return <div className="boards-container">Error: {error}</div>;

  return (
    <div className="boards-container">
      <h1>My Boards</h1>
      <div className="boards-list">
        {boards.length === 0 ? (
          <p>No boards yet. Create a new one to get started!</p>
        ) : (
          boards.map((board) => (
            <div key={board.id} className="board-card">
              <h3>{board.name}</h3>
              <p>{board.description}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Boards;
