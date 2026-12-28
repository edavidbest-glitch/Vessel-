import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, MessageSquare, Send } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  markConversationRead,
  sendMessage,
  subscribeMessages,
} from '../services/marketplaceService';
import type { Conversation, Message } from '../types/marketplace';

interface MessagesViewProps {
  conversations: Conversation[];
  selectedConversationId: string | null;
  onSelectConversation: (id: string | null) => void;
}

function formatTime(d: Date | null): string {
  if (!d) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function MessagesView({
  conversations,
  selectedConversationId,
  onSelectConversation,
}: MessagesViewProps) {
  const { user, profile } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const activeConv = conversations.find((c) => c.id === selectedConversationId) ?? null;

  useEffect(() => {
    setSendError('');
    if (!activeConv || !user) {
      setMessages([]);
      return;
    }
    markConversationRead(activeConv, user.uid).catch(console.error);
    const unsub = subscribeMessages(activeConv.id, setMessages);
    return unsub;
  }, [activeConv?.id, user?.uid]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !activeConv || !draft.trim() || sending) return;
    setSending(true);
    setSendError('');
    try {
      await sendMessage({
        conversation: activeConv,
        senderId: user.uid,
        senderName: profile?.displayName || user.displayName || 'Member',
        text: draft,
      });
      setDraft('');
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Message could not be sent. Please retry.');
    } finally {
      setSending(false);
    }
  };

  if (conversations.length === 0) {
    return (
      <div className="py-16 px-6 text-center rounded-2xl bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800">
        <MessageSquare className="w-8 h-8 text-zinc-400 mx-auto" strokeWidth={1.6} />
        <h3 className="mt-3 font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
          No conversations yet
        </h3>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Open any live listing and select “Message seller” to start chatting.
        </p>
      </div>
    );
  }

  return (
    <div className="grid md:grid-cols-12 rounded-2xl bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 overflow-hidden min-h-[460px]">
      {/* Thread list */}
      <div
        className={`md:col-span-4 border-r border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-800/80 ${
          activeConv ? 'hidden md:block' : 'block'
        }`}
      >
        {conversations.map((conv) => {
          const isBuyer = user?.uid === conv.buyerId;
          const otherName = isBuyer ? conv.sellerName : conv.buyerName;
          const unread = isBuyer ? conv.unreadByBuyer : conv.unreadBySeller;
          const selected = conv.id === activeConv?.id;

          return (
            <button
              key={conv.id}
              type="button"
              onClick={() => onSelectConversation(conv.id)}
              className={`w-full text-left p-4 flex flex-col gap-1 transition-colors cursor-pointer ${
                selected
                  ? 'bg-zinc-100/80 dark:bg-zinc-800/60'
                  : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                  {otherName}
                </span>
                {unread && (
                  <span className="text-[11px] font-medium text-[#0F5C4D] dark:text-[#2BA088] shrink-0">
                    Unread
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                {conv.listingTitle}
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-300 truncate mt-0.5">
                {conv.lastMessage || 'No messages yet'}
              </p>
            </button>
          );
        })}
      </div>

      {/* Active Chat */}
      <div
        className={`md:col-span-8 flex flex-col ${
          activeConv ? 'flex' : 'hidden md:flex'
        }`}
      >
        {!activeConv ? (
          <div className="flex-1 flex items-center justify-center p-8 text-sm text-zinc-500 dark:text-zinc-400">
            Select a conversation to view message history.
          </div>
        ) : (
          <>
            <div className="flex items-center gap-3 px-4 py-3 border-b border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => onSelectConversation(null)}
                aria-label="Back to conversations"
                className="md:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-600 dark:text-zinc-300"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                  {user?.uid === activeConv.buyerId ? activeConv.sellerName : activeConv.buyerName}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                  Re: {activeConv.listingTitle}
                </p>
              </div>
            </div>

            <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[380px]">
              {messages.map((msg) => {
                const mine = msg.senderId === user?.uid;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[82%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                        mine
                          ? 'bg-[#0F5C4D] dark:bg-[#2BA088] text-white'
                          : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100'
                      }`}
                    >
                      {msg.text}
                    </div>
                    <span className="mt-1 text-[11px] text-zinc-400 tabular-nums px-1">
                      {formatTime(msg.createdAt)}
                    </span>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            {sendError && (
              <p
                role="alert"
                className="mx-3 mt-2 text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl px-3 py-2"
              >
                {sendError}
              </p>
            )}

            <form
              onSubmit={handleSend}
              className="p-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center gap-2"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Write a message..."
                maxLength={1000}
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#0F5C4D]/25"
              />
              <button
                type="submit"
                disabled={sending || !draft.trim()}
                aria-label="Send message"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-[#0F5C4D] hover:bg-[#0B4A3E] dark:bg-[#2BA088] text-white flex items-center justify-center cursor-pointer disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
