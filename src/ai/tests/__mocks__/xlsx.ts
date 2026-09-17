export default {
  read: (_data: any) => ({ Sheets: {}, SheetNames: [] }),
  utils: {
    sheet_to_csv: (_sheet: any) => 'col1,col2\nval1,val2',
  },
};
