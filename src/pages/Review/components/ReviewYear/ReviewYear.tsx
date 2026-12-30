import React, { useCallback, useMemo } from 'react';
import { Season, YearSeason } from '../../ReviewFitler.ts';
import './ReviewYear.less';
import { Select } from 'antd';
import { generateYears } from '../../../../utils/GetYearSeason/getReviewYear.ts';

type ReviewYearProps = {
  changeYear(value: YearSeason): void;
  activeCycle?: { year: number; season: Season };
  value: string;
  disabled?: boolean;
};

const ReviewYear: React.FC<ReviewYearProps> = ({ changeYear, activeCycle, value, disabled }) => {
  const years = useMemo(
    () => generateYears(activeCycle?.year, activeCycle?.season),
    [activeCycle],
  );

  const handleChange = useCallback(
    (value: YearSeason) => {
      changeYear(value);
    },
    [changeYear],
  );

  return (
    <div className="reviewYear">
      {years && (
        <Select
          value={value}
          disabled={disabled}
          style={{ width: '80%' }}
          onSelect={(value: string) => {
            handleChange(value as YearSeason);
          }}
          options={years}
        />
      )}
    </div>
  );
};

export default ReviewYear;
