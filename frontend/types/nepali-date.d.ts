declare module 'nepali-date' {
  export default class NepaliDate {
    constructor(date?: Date | string | number);
    format(format: string): string;
  }
}
