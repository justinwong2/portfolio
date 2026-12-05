import type { Message } from '@/data/messages';
import styles from './post-it.module.css';

interface PostItProps {
  message: Message;
}

export function PostIt({ message }: PostItProps) {
  return (
    <div
      className={`${styles.postIt} ${styles[message.color]}`}
      style={{
        // Clamp so a note never hangs past the board edge
        left: `min(${message.positionX}%, calc(100% - var(--note-width) - 8px))`,
        top: `min(${message.positionY}%, calc(100% - 140px))`,
        '--rotation': `${message.rotation}deg`,
      } as React.CSSProperties}
    >
      <span className={styles.author}>— {message.authorName}</span>
      <p className={styles.content}>{message.content}</p>
    </div>
  );
}
