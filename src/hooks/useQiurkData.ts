import { useContext } from 'react';
import { QiurkDataContext, type QiurkDataValue } from './qiurkDataContext';

export function useQiurkData(): QiurkDataValue {
  const value = useContext(QiurkDataContext);

  if (!value) {
    throw new Error('useQiurkData должен использоваться внутри QiurkDataProvider');
  }

  return value;
}
