export class LiveSiteAddressError extends Error {
  constructor(fileName: string) {
    super(`The liveSite of ${fileName} needs an address.`);
    this.name = 'LiveSiteAddressError';
  }
}
