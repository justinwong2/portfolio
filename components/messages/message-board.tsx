'use client';

import { useState, useEffect } from 'react';
import type { Message } from '@/data/messages';
import { PostIt } from './post-it';
import { MessageForm } from './message-form';
import styles from './message-board.module.css';

const LOAD_ERROR = 'Couldn’t load messages. Refresh the page to try again.';
const POST_ERROR = 'Couldn’t post your message. Check your connection and try again.';

export function MessageBoard() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    async function loadMessages() {
      try {
        const response = await fetch('/api/messages');
        if (!response.ok) throw new Error('Failed to fetch');
        const data = await response.json();
        setMessages(data);
      } catch (err) {
        console.error('Failed to load messages:', err);
        setError(LOAD_ERROR);
      } finally {
        setIsLoading(false);
      }
    }
    loadMessages();
  }, []);

  const handleNewMessage = async (authorName: string, content: string) => {
    setIsSubmitting(true);
    setError(null);
    setStatus('');

    try {
      const response = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ authorName, content }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || POST_ERROR);
      }

      const newMessage = await response.json();
      setMessages((prev) => [...prev, newMessage]);
      setStatus('Message posted.');
    } catch (err) {
      setError(err instanceof Error && err.message !== 'Failed to fetch' ? err.message : POST_ERROR);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isEmpty = !isLoading && !error && messages.length === 0;

  return (
    <div className={styles.wrapper}>
      <MessageForm onSubmit={handleNewMessage} disabled={isSubmitting} />
      {/* Live regions stay mounted so updates are announced */}
      <div role="alert" className={error ? styles.error : undefined}>{error}</div>
      <div role="status" className="sr-only">{status}</div>
      <div className={styles.board} aria-busy={isLoading}>
        <div className={styles.lines} aria-hidden="true" />

        {isLoading && (
          <div className={styles.loadingState}>Loading messages…</div>
        )}

        {isEmpty && (
          <div className={styles.loadingState}>No messages yet. Be the first to leave one.</div>
        )}

        {messages.map((message) => (
          <PostIt key={message.id} message={message} />
        ))}
      </div>
    </div>
  );
}
