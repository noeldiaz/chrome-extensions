# Screener privacy

Updated December 12, 2026

Screener has no analytics or developer-operated upload service. A temporary browser database holds captures for the editor, including the source page title and URL for page captures. Desktop screenshots omit those page details. Opening a capture consumes the stored copy. Unclaimed copies expire after five minutes. Browser alarms and worker startup request cleanup. Sleep or a stopped browser can delay physical deletion. Close the editor to discard its working image. Downloaded files and clipboard copies remain under your control.

## Ticket submission

Submit sends the annotated screenshot, entered title and optional description to the HTTPS service you configure. Check the destination, image and text before sending. You can separately include the displayed page URL without its query or fragment, the original page title and device details including browser identification, screen dimensions and pixel ratio. Even the path alone may identify a person. Submissions include a retry identifier and the matching bearer token if configured. The recipient controls retention. Check for an existing ticket after connection failures.

## Storage and access

Only the endpoint URL can roam through optional browser sync. Keep secrets out of the URL. Theme and new tokens stay on this device. Older versions may have stored a token in browser sync. With sync on, this version deletes that old account copy and asks you to enter the token again on each device that needs it. Turning off sync leaves existing account data intact. Backup files exclude tokens and captures but can include the endpoint URL. Clear a token by emptying its field and saving.

Active-tab access and scripting support selection, measurement and page capture. Clipboard and downloads handle explicit exports. Chromium offscreen access supports screen capture. Alarms help expire abandoned captures. The browser may request access to the selected HTTPS host when you submit. Review granted hosts in browser extension settings.
