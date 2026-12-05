'use client';

import { useEffect, useRef } from 'react';
import type { Experience } from '@/data/experiences';
import { Tag } from '@/components/tag';
import styles from './experience-modal.module.css';

interface ExperienceModalProps {
  experience: Experience;
  onClose: () => void;
}

export function ExperienceModal({ experience, onClose }: ExperienceModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  // Native modal dialog: traps focus, handles Escape and restores focus on close
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  const close = () => dialogRef.current?.close();

  return (
    <dialog
      ref={dialogRef}
      className={styles.modal}
      aria-labelledby="experience-modal-title"
      onClose={onClose}
      onClick={(e) => {
        // Clicks on the backdrop target the dialog element itself
        if (e.target === e.currentTarget) close();
      }}
    >
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <span className={styles.num}>{experience.num}</span>
          <span className={styles.period}>{experience.period}</span>
        </div>
        <button
          className={styles.closeBtn}
          onClick={close}
          aria-label="Close"
        >
          ✕
        </button>
      </header>

      <div className={styles.content}>
        <h2 id="experience-modal-title" className={styles.company}>{experience.company}</h2>
        <p className={styles.role}>{experience.role}</p>
        <p className={styles.location}>{experience.location}</p>

        <div className={styles.tags}>
          {experience.tags.map((tag) => (
            <Tag key={tag} label={tag} />
          ))}
        </div>

        <div className={styles.divider} />

        <div className={styles.writeup}>
          {experience.writeup.split('\n\n').map((paragraph, i) => (
            <p key={i}>
              {paragraph.split('\n').map((line, j, arr) => (
                <span key={j}>
                  {line}
                  {j < arr.length - 1 && <br />}
                </span>
              ))}
            </p>
          ))}
        </div>

        {experience.companyUrl && (
          <div className={styles.links}>
            <a
              href={experience.companyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.link}
            >
              Visit Company ↗
            </a>
          </div>
        )}
      </div>
    </dialog>
  );
}
