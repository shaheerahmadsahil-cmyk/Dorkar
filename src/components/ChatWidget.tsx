"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Image as ImageIcon, MessageCircle, Send, X } from "lucide-react";
import { useStore } from "./StoreProvider";

interface ChatMsg {
  id: string;
  senderId: string;
  text: string;
  imageUrl?: string | null;
  createdAt: string;
  sender: { id: string; name: string };
}

export function ChatWidget({
  storeId,
  storeName,
  productId,
  productName,
  isOnline,
  onClose,
}: {
  storeId: string;
  storeName: string;
  productId?: string;
  productName?: string;
  isOnline?: boolean;
  onClose: () => void;
}) {
  const { user, showToast } = useStore();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [text, setText] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadMessages = useCallback(async (convId: string) => {
    const res = await fetch(`/api/messages?conversationId=${encodeURIComponent(convId)}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setMessages(data.conversation?.messages || []);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    fetch("/api/messages", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        const match = (d.conversations || []).find((c: { storeId: string }) => c.storeId === storeId);
        if (match) {
          setConversationId(match.id);
          loadMessages(match.id);
        }
      })
      .catch(() => {});
  }, [user, storeId, loadMessages]);

  useEffect(() => {
    if (!conversationId) return;
    const t = setInterval(() => loadMessages(conversationId), 3500);
    return () => clearInterval(t);
  }, [conversationId, loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleImageUpload = async (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    const data = await res.json();
    if (res.ok && data.url) {
      setImageUrl(data.url);
    } else {
      showToast(data.error || "Image upload failed", "error");
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() && !imageUrl) return;
    setSending(true);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: conversationId || undefined,
          storeId,
          productId,
          text: text.trim() || "Sent an image",
          imageUrl: imageUrl || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Failed to send", "error");
      } else {
        setConversationId(data.conversationId);
        setMessages((prev) => [...prev, data.message]);
        setText("");
        setImageUrl("");
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-50 w-96 max-w-[94vw] bg-white border border-gray-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
      <div className="bg-emerald-700 text-white px-4 py-3 flex items-center justify-between">
        <div>
          <div className="font-bold text-sm flex items-center gap-2">
            <MessageCircle className="w-4 h-4" /> {storeName}
          </div>
          <div className="text-[11px] text-emerald-100 flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${isOnline ? "bg-green-300" : "bg-gray-300"}`} />
            {isOnline ? "Online now" : "Typically replies within minutes"}
          </div>
        </div>
        <button type="button" onClick={onClose} className="p-1 hover:bg-emerald-800 rounded-lg">
          <X className="w-4 h-4" />
        </button>
      </div>

      {productName && (
        <div className="bg-emerald-50 border-b border-emerald-100 px-4 py-1.5 text-[11px] text-emerald-800 font-semibold truncate">
          Asking about: {productName}
        </div>
      )}

      {!user ? (
        <div className="p-6 text-center space-y-3">
          <p className="text-sm text-gray-600">Sign in to chat privately with {storeName}.</p>
          <Link href="/auth/login" className="inline-block bg-emerald-600 text-white font-bold px-5 py-2 rounded-xl text-xs">
            Sign In to Chat
          </Link>
        </div>
      ) : (
        <>
          <div className="h-72 overflow-y-auto p-4 space-y-3 bg-gray-50">
            {messages.length === 0 ? (
              <div className="text-center text-xs text-gray-400 py-10">
                Start a conversation with {storeName}.
              </div>
            ) : (
              messages.map((m) => {
                const mine = m.senderId === user.id;
                return (
                  <div key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                    <div
                      className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-xs space-y-1.5 ${
                        mine ? "bg-emerald-600 text-white" : "bg-white border border-gray-200 text-gray-800"
                      }`}
                    >
                      {m.imageUrl && <img src={m.imageUrl} alt="attachment" className="rounded-lg max-h-36 object-contain" />}
                      <p>{m.text}</p>
                    </div>
                    <span className="text-[10px] text-gray-400 mt-0.5">
                      {new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          {imageUrl && (
            <div className="px-3 py-1.5 bg-gray-100 border-t flex items-center justify-between text-xs">
              <span className="truncate text-emerald-700 font-semibold">Image attached</span>
              <button type="button" onClick={() => setImageUrl("")} className="text-red-500 font-bold">
                Remove
              </button>
            </div>
          )}

          <form onSubmit={handleSend} className="p-2.5 border-t border-gray-200 bg-white flex items-center gap-2">
            <label className="cursor-pointer p-2 text-gray-500 hover:text-emerald-700">
              <ImageIcon className="w-4 h-4" />
              <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0])} />
            </label>
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write a message..."
              className="flex-1 text-xs px-3 py-2 border border-gray-200 rounded-xl focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={sending}
              className="bg-emerald-600 hover:bg-emerald-700 text-white p-2 rounded-xl"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </>
      )}
    </div>
  );
}
