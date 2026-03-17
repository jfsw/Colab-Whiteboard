import React, { useState, useRef, useEffect } from 'react';
import { Trash, Save, StepBack } from "lucide-react";
import '../styles/Whiteboard.css';

const Whiteboard = () => {
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [context, setContext] = useState(null);
  const [boardId, setBoardId] = useState(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight - 100;
      const ctx = canvas.getContext('2d');
      setContext(ctx);
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
    }
  }, []);

  const startDrawing = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    context.beginPath();
    context.moveTo(x, y);
    setIsDrawing(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    context.lineTo(x, y);
    context.stroke();
  };

  const stopDrawing = () => {
    context.closePath();
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    context.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
  };

  const saveBoard = () => {
    // Save board to API
    console.log('Saving board...');
  };


  return (  
    <div className="whiteboard-container">
      <div className="whiteboard-inner-container">
         <canvas
        ref={canvasRef}
        className="whiteboard-canvas"
        onMouseDown={startDrawing}
        onMouseMove={draw}
        onMouseUp={stopDrawing}
        onMouseLeave={stopDrawing}
      /> </div>
      <div className="whiteboard-toolbar">
        <button onClick={clearCanvas} className="toolbar-btn" title="Clear Canvas">
          <Trash size={24} />
        </button>
        <button onClick={saveBoard} className="toolbar-btn" title="Save Board">
          <Save size={24} />
        </button>
        <button className="toolbar-btn" title="Save Board">
          <Save size={24} />
        </button>
        <button className="toolbar-btn" title="Save Board">
          <Save size={24} />
        </button>
        <button className="toolbar-btn" title="Save Board">
          <Save size={24} />
        </button>
        <button className="toolbar-btn" title="Save Board">
          <StepBack size={24} />
        </button>
      </div>
    </div>
  );

  // return (
  //   <div className="whiteboard-container">
  //     <div className="whiteboard-toolbar">
  //       <button onClick={clearCanvas} className="toolbar-btn">Clear</button>
  //       <button onClick={saveBoard} className="toolbar-btn">Save</button>
  //       <div className="toolbar-controls">
  //         <label htmlFor="strokeColor">Color: </label>
  //         <input
  //           type="color"
  //           id="strokeColor"
  //           onChange={(e) => context && (context.strokeColor = e.target.value)}
  //           defaultValue="#000000"
  //         />
  //       </div>
  //     </div>
      
  //     <canvas
  //       ref={canvasRef}
  //       className="whiteboard-canvas"
  //       onMouseDown={startDrawing}
  //       onMouseMove={draw}
  //       onMouseUp={stopDrawing}
  //       onMouseLeave={stopDrawing}
  //     />
  //   </div>
  // );
};

export default Whiteboard;