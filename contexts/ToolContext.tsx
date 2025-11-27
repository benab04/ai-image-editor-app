// ToolContext.tsx
import React, { createContext, useContext, useState } from 'react';

type ToolContextType = {
  selectedTool: string | null;
  setSelectedTool: (toolId: string | null) => void;
};

const ToolContext = createContext<ToolContextType>({
  selectedTool: null,
  setSelectedTool: () => {},
});

export const ToolProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [selectedTool, setSelectedTool] = useState<string | null>(null);

  return (
    <ToolContext.Provider value={{ selectedTool, setSelectedTool }}>
      {children}
    </ToolContext.Provider>
  );
};

export const useToolContext = () => useContext(ToolContext);
