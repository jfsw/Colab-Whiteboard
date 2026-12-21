import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { boardsService } from "../services/boardsService";
import "../styles/shared.css";

const Share = () => {
  const { token } = useParams();
  const navigate = useNavigate();
  const [message, setMessage] = useState("Accepting board invitation...");

  useEffect(() => {
    boardsService
      .acceptShareLink(token)
      .then((response) => {
        const boardId = response?.data?.id;
        if (!boardId) {
          throw new Error("The shared board is unavailable");
        }
        navigate(`/board?boardId=${encodeURIComponent(boardId)}`, {
          replace: true,
        });
      })
      .catch((error) => {
        setMessage(
          error instanceof Error ? error.message : "Unable to accept share link",
        );
      });
  }, [navigate, token]);

  return (
    <main className="route-loading" role="status">
      {message}
    </main>
  );
};

export default Share;
