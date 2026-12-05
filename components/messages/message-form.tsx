'use client';

import { useRef, useState } from 'react';
import styles from './message-form.module.css';

interface MessageFormProps {
  onSubmit: (authorName: string, content: string) => void;
  disabled?: boolean;
}

const MAX_MESSAGE_LENGTH = 50;
const MAX_NAME_LENGTH = 30;

export function MessageForm({ onSubmit, disabled = false }: MessageFormProps) {
  const [authorName, setAuthorName] = useState('');
  const [content, setContent] = useState('');
  const [missing, setMissing] = useState<'name' | 'content' | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (disabled) return;
    // Validate on submit and focus the first empty field
    if (!authorName.trim()) {
      setMissing('name');
      nameRef.current?.focus();
      return;
    }
    if (!content.trim()) {
      setMissing('content');
      contentRef.current?.focus();
      return;
    }
    setMissing(null);
    onSubmit(authorName.trim(), content.trim());
    setContent('');
  };

  const remaining = MAX_MESSAGE_LENGTH - content.length;

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <div className={styles.nameWrapper}>
        <label htmlFor="message-name" className="sr-only">Your name</label>
        <input
          ref={nameRef}
          id="message-name"
          name="name"
          type="text"
          autoComplete="name"
          className={styles.nameInput}
          value={authorName}
          onChange={(e) => {
            setAuthorName(e.target.value.slice(0, MAX_NAME_LENGTH));
            if (missing === 'name') setMissing(null);
          }}
          placeholder="Your name"
          maxLength={MAX_NAME_LENGTH}
          disabled={disabled}
          aria-invalid={missing === 'name'}
          aria-describedby={missing === 'name' ? 'message-form-error' : undefined}
        />
      </div>
      <div className={styles.inputWrapper}>
        <label htmlFor="message-content" className="sr-only">Message</label>
        <input
          ref={contentRef}
          id="message-content"
          name="message"
          type="text"
          autoComplete="off"
          className={styles.input}
          value={content}
          onChange={(e) => {
            setContent(e.target.value.slice(0, MAX_MESSAGE_LENGTH));
            if (missing === 'content') setMissing(null);
          }}
          placeholder="Leave a message…"
          maxLength={MAX_MESSAGE_LENGTH}
          disabled={disabled}
          aria-invalid={missing === 'content'}
          aria-describedby={missing === 'content' ? 'message-form-error message-counter' : 'message-counter'}
        />
        <span id="message-counter" className={`${styles.counter} ${remaining <= 10 ? styles.counterLow : ''}`}>
          {content.length}/{MAX_MESSAGE_LENGTH}
        </span>
      </div>
      <button
        type="submit"
        className={styles.submitBtn}
        disabled={disabled}
      >
        {disabled ? 'POSTING…' : 'POST'}
      </button>
      {missing && (
        <p id="message-form-error" className={styles.fieldError}>
          {missing === 'name' ? 'Enter your name to post a message.' : 'Write a message before posting.'}
        </p>
      )}
    </form>
  );
}
