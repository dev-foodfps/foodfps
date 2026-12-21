import { useDisplayRanks, RANK_LABELS } from "@/hooks/useDisplayRanks";
import { useState, useRef, useEffect, useCallback } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Send, MessageSquare, AlertTriangle, Ban } from "lucide-react";
import { containsProfanity, filterProfanity } from "../utils/profanity";


interface ChatMessage {
  id: string;
  text: string;
  isSystem?: boolean;
  timestamp: Date;
}

interface ChatProps {
  isAdmin: boolean;
  allUnlocked: boolean;
  flyMode: boolean;
  onToggleUnlock: () => void;
  onToggleFly: () => void;
  username: string;
  onFocusChange?: (focused: boolean) => void;
  onSpawnEnemies?: (count: number) => void; // New: callback to spawn enemies
  userId?: string;
}

export const Chat = ({ 
  isAdmin, 
  allUnlocked, 
  flyMode,
  onToggleUnlock, 
  onToggleFly,
  username,
  onFocusChange,
  onSpawnEnemies,
  userId
}: ChatProps) => {
  const rankOf = useDisplayRanks([userId]);
  const rank = rankOf(userId);
  const nameTag = rank && RANK_LABELS[rank] ? `${username} [${RANK_LABELS[rank]}]` : username;
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: '1', text: 'Welcome to the game! Press C to chat.', isSystem: true, timestamp: new Date() }
  ]);
  const [inputValue, setInputValue] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [warningCount, setWarningCount] = useState(0);
  const [isBanned, setIsBanned] = useState(false);
  const [showWarning, setShowWarning] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const warningTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // profanity helpers live in ../utils/profanity
  const filterMessage = useCallback((message: string): string => filterProfanity(message), []);

  const containsSwearWord = useCallback((message: string): boolean => containsProfanity(message), []);


  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't open chat if typing in any input
      const activeElement = document.activeElement;
      const isTypingInInput = activeElement?.tagName === 'INPUT' || activeElement?.tagName === 'TEXTAREA';
      
      if (e.key.toLowerCase() === 'c' && !isFocused && !isTypingInInput) {
        e.preventDefault();
        setIsOpen(true);
        setTimeout(() => inputRef.current?.focus(), 50);
      }
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
        setIsFocused(false);
        inputRef.current?.blur();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFocused, isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Listen for external chat messages (e.g. from AI Autopilot)
  useEffect(() => {
    const handleExternalMessage = (e: CustomEvent<string>) => {
      const msg: ChatMessage = {
        id: Date.now().toString(),
        text: `${nameTag}: ${e.detail}`,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, msg]);
      if (!isOpen) setIsOpen(true);
    };
    window.addEventListener('autopilot-chat' as any, handleExternalMessage as any);
    return () => window.removeEventListener('autopilot-chat' as any, handleExternalMessage as any);
  }, [nameTag, isOpen]);

  const addSystemMessage = (text: string) => {
    const systemMessage: ChatMessage = {
      id: (Date.now() + 1).toString(),
      text,
      isSystem: true,
      timestamp: new Date()
    };
    return systemMessage;
  };

  const handleSend = () => {
    if (!inputValue.trim()) return;
    if (isBanned) return;

    let finalMessage = inputValue;
    let gotWarning = false;

    // Check for swear words (but not for admin commands)
    const command = inputValue.toLowerCase().trim();
    if (!command.startsWith('/') && containsSwearWord(inputValue)) {
      finalMessage = filterMessage(inputValue);
      gotWarning = true;

      const newWarningCount = warningCount + 1;
      setWarningCount(newWarningCount);

      if (newWarningCount >= 2) {
        setIsBanned(true);
        setMessages(prev => [...prev, addSystemMessage('🚫 You have been banned from chat due to repeated violations.')]);
        setInputValue("");
        return;
      } else {
        setShowWarning(true);
        if (warningTimeoutRef.current) {
          clearTimeout(warningTimeoutRef.current);
        }
        warningTimeoutRef.current = setTimeout(() => {
          setShowWarning(false);
        }, 10000);
        setMessages(prev => [...prev, addSystemMessage(`⚠️ Warning #${newWarningCount}: Please refrain from using inappropriate language. Two warnings will result in a chat ban.`)]);
      }
    }

    const newMessage: ChatMessage = {
      id: Date.now().toString(),
      text: `${nameTag}: ${gotWarning ? finalMessage : inputValue}`,
      timestamp: new Date()
    };

    // Check for admin commands
    if (command.startsWith('/') && isAdmin) {
      // Check for /spawn command with number argument
      const spawnMatch = command.match(/^\/spawn\s+(\d+)$/);
      if (spawnMatch) {
        const count = parseInt(spawnMatch[1]!, 10);
        if (count >= 10 && count <= 100) {
          onSpawnEnemies?.(count);
          setMessages(prev => [...prev, newMessage, addSystemMessage(
            `👹 Spawning ${count} enemies at random positions!`
          )]);
        } else {
          setMessages(prev => [...prev, newMessage, addSystemMessage(
            '❌ /spawn requires a number between 10 and 100. Example: /spawn 50'
          )]);
        }
        setInputValue("");
        return;
      }
      
      switch (command) {
        case '/unlock':
          onToggleUnlock();
          setMessages(prev => [...prev, newMessage, addSystemMessage(
            allUnlocked ? '🔒 Weapons LOCKED' : '🔓 All weapons UNLOCKED!'
          )]);
          break;
        case '/fly':
          onToggleFly();
          setMessages(prev => [...prev, newMessage, addSystemMessage(
            flyMode ? '🚶 Fly mode DISABLED' : '🦅 Fly mode ENABLED! Use Space to go up, Shift to go down'
          )]);
          break;
        case '/help':
          setMessages(prev => [...prev, newMessage, addSystemMessage(
            '📋 Admin Commands: /unlock, /fly, /spawn [10-100], /help'
          )]);
          break;
        default:
          setMessages(prev => [...prev, newMessage, addSystemMessage(
            '❓ Unknown command. Type /help for available commands.'
          )]);
      }
    } else if (command.startsWith('/') && !isAdmin) {
      setMessages(prev => [...prev, newMessage, addSystemMessage(
        '❌ You do not have permission to use commands.'
      )]);
    } else {
      setMessages(prev => [...prev, newMessage]);
    }

    setInputValue("");
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSend();
    }
  };

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (warningTimeoutRef.current) {
        clearTimeout(warningTimeoutRef.current);
      }
    };
  }, []);

  return (
    <div className="absolute bottom-4 left-4 w-80 z-20">
      {/* Warning banner */}
      {showWarning && !isBanned && (
        <div className="mb-2 px-3 py-2 bg-orange-500/90 backdrop-blur-sm rounded-lg border border-orange-400 flex items-center gap-2 animate-pulse">
          <AlertTriangle className="w-4 h-4 text-white" />
          <span className="text-xs text-white font-medium">Warning #{warningCount}: Watch your language!</span>
        </div>
      )}

      {/* Ban banner */}
      {isBanned && (
        <div className="mb-2 px-3 py-2 bg-red-600/90 backdrop-blur-sm rounded-lg border border-red-500 flex items-center gap-2">
          <Ban className="w-4 h-4 text-white" />
          <span className="text-xs text-white font-medium">You are banned from chat.</span>
        </div>
      )}

      {/* Chat toggle button with label */}
      <button
        data-shop-button
        onClick={() => setIsOpen(!isOpen)}
        className="mb-2 px-3 py-2 bg-background/80 backdrop-blur-sm rounded-lg border border-border hover:bg-background/90 transition-colors flex items-center gap-2"
      >
        <MessageSquare className="w-5 h-5" />
        <span className="text-sm font-medium">{isOpen ? 'Close Chat' : 'Chat (C)'}</span>
      </button>

      {/* Chat window */}
      {isOpen && (
        <div className="bg-background/90 backdrop-blur-sm rounded-lg border border-border overflow-hidden">
          {/* Messages area */}
          <div className="h-48 overflow-y-auto p-3 space-y-1">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`text-sm ${msg.isSystem ? 'text-primary font-medium' : 'text-foreground'}`}
              >
                {msg.text}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* Input area */}
          <div className="flex gap-2 p-2 border-t border-border">
            <Input
              ref={inputRef}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyPress={handleKeyPress}
              onFocus={() => {
                setIsFocused(true);
                onFocusChange?.(true);
              }}
              onBlur={() => {
                setIsFocused(false);
                onFocusChange?.(false);
              }}
              placeholder={isBanned ? "You are banned from chat." : "Type a message... (C to chat)"}
              className="flex-1 h-8 text-sm bg-background/50"
              disabled={isBanned}
            />
            <Button size="sm" onClick={handleSend} className="h-8 w-8 p-0" disabled={isBanned}>
              <Send className="w-4 h-4" />
            </Button>
          </div>

          {/* Admin indicator */}
          {isAdmin && (
            <div className="px-3 py-1 text-xs text-muted-foreground border-t border-border">
              Admin commands: /unlock /fly /help
            </div>
          )}

          {/* Active modes indicator */}
          {isAdmin && (flyMode || allUnlocked) && (
            <div className="px-3 py-1 text-xs text-primary border-t border-border flex gap-2">
              {allUnlocked && <span>🔓</span>}
              {flyMode && <span>🦅</span>}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
