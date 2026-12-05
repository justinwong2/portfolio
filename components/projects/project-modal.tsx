'use client';

import { useEffect, useRef } from 'react';
import type { Project } from '@/data/projects';
import { Tag } from '@/components/tag';
import styles from './project-modal.module.css';

interface ProjectModalProps {
  project: Project;
  onClose: () => void;
}

export function ProjectModal({ project, onClose }: ProjectModalProps) {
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
      aria-labelledby="project-modal-title"
      onClose={onClose}
      onClick={(e) => {
        // Clicks on the backdrop target the dialog element itself
        if (e.target === e.currentTarget) close();
      }}
    >
      {/* Header */}
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <span className={styles.num}>{project.num}</span>
          <span className={styles.meta}>{project.year} · {project.role}</span>
        </div>
        <button
          className={styles.closeBtn}
          onClick={close}
          aria-label="Close"
        >
          ✕
        </button>
      </header>

      {/* Content */}
      <div className={styles.content}>
        <h2 id="project-modal-title" className={styles.title}>{project.title}</h2>
        <p className={styles.subtitle}>{project.subtitle}</p>

        <div className={styles.tags}>
          {project.tags.map((tag) => (
            <Tag key={tag} label={tag} />
          ))}
        </div>

        <div className={styles.divider} />

        <div className={styles.writeup}>
          {project.writeup.split('\n\n').map((paragraph, i) => (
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

        {/* Links */}
        <div className={styles.links}>
          {project.githubUrl && (
            <a
              href={project.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.link}
            >
              GitHub ↗
            </a>
          )}
          {project.demoUrl ? (
            <a
              href={project.demoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`${styles.link} ${styles.linkPrimary}`}
            >
              Live Demo ↗
            </a>
          ) : (
            <span className={`${styles.link} ${styles.linkDisabled}`}>
              No live demo
            </span>
          )}
        </div>
      </div>
    </dialog>
  );
}
