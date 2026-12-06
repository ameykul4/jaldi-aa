import sys

from jaldi.setpiece.stakes import main, optin

optin() if sys.argv[1:] == ["optin"] else main()
