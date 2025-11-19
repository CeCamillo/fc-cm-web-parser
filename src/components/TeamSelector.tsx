import React, { useState, useMemo } from 'react';
import styles from '@/styles/TeamSelector.module.css';

interface TeamSelectorProps {
  teams: string[];
  onSelect: (team: string) => void;
}

const TeamSelector: React.FC<TeamSelectorProps> = ({ teams, onSelect }) => {
  const [search, setSearch] = useState('');

  const filteredTeams = useMemo(() => {
    return teams.filter(team =>
      team.toLowerCase().includes(search.toLowerCase())
    ).sort();
  }, [teams, search]);

  return (
    <div className={styles.container}>
      <h2 className={styles.title}>Select Your Team</h2>

      <div className={styles.searchWrapper}>
        <svg
          className={styles.searchIcon}
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="11" cy="11" r="8"></circle>
          <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
        <input
          type="text"
          className={styles.searchInput}
          placeholder="Search for your club..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          autoFocus
        />
      </div>

      <div className={styles.list}>
        {filteredTeams.length > 0 ? (
          filteredTeams.map((team) => (
            <div
              key={team}
              className={styles.item}
              onClick={() => onSelect(team)}
            >
              {team}
            </div>
          ))
        ) : (
          <div className={styles.emptyState}>
            No teams found matching "{search}"
          </div>
        )}
      </div>
    </div>
  );
};

export default TeamSelector;
