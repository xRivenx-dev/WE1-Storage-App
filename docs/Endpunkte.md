# Auth

| Method | URI | Description | Request | Response |
| - | - | - | - | - |
| POST | /auth | Logs in a user with email and password, returning a JWT token in a cookie and a refresh token in the body. | <pre>{<br/>  "email": "max.musterman@example.com",<br/>  "password": ""<br/>}</pre> | 200 <pre>[Headers] <br/>Set-Cookie: refresh_token=abcde12345; Path=/; HttpOnly</pre><pre>{<br/>  "message": "Logged in successfully.",<br/>  "accessToken": "accessToken12345"<br/>}</pre><br/><br/>400 <pre>{<br/>  "message": "Password or email wrong."<br/>}</pre> |
|   |   |   |   |   |
| DELETE | /auth/logout | Logs out a user by invalidating the provided refresh token and clearing the JWT cookie. | <pre>[Headers] <br/>Cookie: refresh_token=...</pre> | 200 <pre>{}</pre><br/><br/>400 <pre>{<br/>  "message": "Token wrong."<br/>}</pre> |
|   |   |   |   |   |
| DELETE | /auth/logout-all | Logs out a user from all devices by invalidating all their refresh tokens. | <pre>[Headers] <br/>Cookie: refresh_token=...</pre> | 200 <pre>{}</pre><br/><br/>400 <pre>{<br/>  "message": "Token wrong."<br/>}</pre> |
|   |   |   |   |   |
| GET | /auth/profile | Retrieves the profile information of the currently authenticated user. | <pre>[Headers] <br/>Authorization: Bearer ...</pre> | 200 <pre>{<br/>  "message": "Welcome to your private profile!",<br/>  "user": {<br/>    "id": 0,<br/>    "email": "max.musterman@example.com",<br/>    "name": "Max Musterman",<br/>    "role": "USER"<br/>  }<br/>}</pre><br/><br/>400 <pre>{<br/>  "message": "Could not find user."<br/>}</pre> |
|   |   |   |   |   |
| POST | /auth/refresh | Allow the user to request an new Access Token | <pre>[Headers] <br/>Cookie: refresh_token=...</pre> | 200 <pre>{<br/>  "message": "Token refreshed.",<br/>  "accessToken": "accessToken12345"<br/>}</pre><br/><br/>401 <pre>{<br/>  "message": ""<br/>}</pre> |

# Items

| Method | URI | Description | Request | Response |
| - | - | - | - | - |
| GET | /items | Retrieves a list of all items in the storage. | <pre>[Headers] <br/>Authorization: Bearer ...</pre> | 200 <pre>{<br/>  "items": [<br/>    {<br/>      "id": 1,<br/>      "name": "Milk",<br/>      "weight": "",<br/>      "subtype": "UHT",<br/>      "amount": 1,<br/>      "location": "Fridge",<br/>      "minimum": 1<br/>    }<br/>  ]<br/>}</pre> |
|   |   |   |   |   |
| POST | /items | Adds a new item to the storage. | <pre>[Headers] <br/>Authorization: Bearer ...</pre><pre>{<br/>  "name": "Milk",<br/>  "weight": "",<br/>  "subtype": "UHT",<br/>  "amount": 1,<br/>  "location": "Fridge",<br/>  "minimum": 1<br/>}</pre> | 201 <pre>{<br/>  "message": "Item created successfully"<br/>}</pre><br/><br/>400 <pre>{<br/>  "message": "Could not create item"<br/>}</pre> |
|   |   |   |   |   |
| GET | /items/:id | Retrieves a single item by its ID. | <pre>[Headers] <br/>Authorization: Bearer ...</pre> | 200 <pre>{<br/>  "id": 1,<br/>  "name": "Milk",<br/>  "weight": "",<br/>  "subtype": "UHT",<br/>  "amount": 1,<br/>  "location": "Fridge",<br/>  "minimum": 1<br/>}</pre><br/><br/>404 <pre>{<br/>  "message": "Item not found"<br/>}</pre> |
|   |   |   |   |   |
| PUT | /items/:id | Updates an existing item's properties. | <pre>[Headers] <br/>Authorization: Bearer ...</pre><pre>{<br/>  "name": "Milk",<br/>  "weight": "",<br/>  "subtype": "UHT",<br/>  "amount": 1,<br/>  "location": "Fridge",<br/>  "minimum": 1<br/>}</pre> | 200 <pre>{<br/>  "message": "Item updated"<br/>}</pre><br/><br/>400 <pre>{<br/>  "message": "Could not update item"<br/>}</pre> |
|   |   |   |   |   |
| DELETE | /items/:id | Deletes an item from the storage by its ID. | <pre>[Headers] <br/>Authorization: Bearer ...</pre> | 200 <pre>{<br/>  "message": "Item deleted"<br/>}</pre><br/><br/>400 <pre>{<br/>  "message": "Could not delete item"<br/>}</pre> |

# Shopping-list

| Method | URI | Description | Request | Response |
| - | - | - | - | - |
| GET | /shopping-list | Retrieves all items currently on the shopping list. | <pre>[Headers] <br/>Authorization: Bearer ...</pre> | 200 <pre>{<br/>  "shoppingList": [<br/>    {<br/>      "id": 1,<br/>      "amount": 5,<br/>      "itemId": 1<br/>    }<br/>  ]<br/>}</pre> |
|   |   |   |   |   |
| POST | /shopping-list | Adds a new item to the shopping list. | <pre>[Headers] <br/>Authorization: Bearer ...</pre><pre>{<br/>  "amount": 5,<br/>  "itemId": 1<br/>}</pre> | 201 <pre>{}</pre> |
|   |   |   |   |   |
| GET | /shopping-list/:id | Retrieves a single shopping list item by its ID. | <pre>[Headers] <br/>Authorization: Bearer ...</pre> | 200 <pre>{<br/>  "id": 1,<br/>  "amount": 5,<br/>  "itemId": 1<br/>}</pre><br/><br/>404 <pre>{}</pre> |
|   |   |   |   |   |
| PUT | /shopping-list/:id | Updates an existing item on the shopping list. | <pre>[Headers] <br/>Authorization: Bearer ...</pre><pre>{<br/>  "amount": 5,<br/>  "itemId": 1<br/>}</pre> | 200 <pre>{}</pre> |
|   |   |   |   |   |
| DELETE | /shopping-list/:id | Deletes an item from the shopping list by its ID. | <pre>[Headers] <br/>Authorization: Bearer ...</pre> | 200 <pre>{}</pre> |

# Users

| Method | URI | Description | Request | Response |
| - | - | - | - | - |
| POST | /users | Creates a new user with the provided name, email, and password. | <pre>[Headers] <br/>Authorization: Bearer ...</pre><pre>{<br/>  "email": "max.musterman@example.com",<br/>  "name": "Max Musterman",<br/>  "password": "Secure!Password",<br/>  "role": ""<br/>}</pre> | 201 <pre>{<br/>  "message": "User created."<br/>}</pre><br/><br/>400 <pre>{<br/>  "message": "Missing Password."<br/>}</pre><br/><br/>409 <pre>{<br/>  "message": "User already exists."<br/>}</pre><br/><br/>500 <pre>{<br/>  "message": "Could not create User."<br/>}</pre> |

# Audit

| Method | URI | Description | Request | Response |
| - | - | - | - | - |
| GET | /audit | Retrieves a list of audit log entries, newest first. | <pre>[Headers] <br/>Authorization: Bearer ...</pre> | 200 <pre>{<br/>  "log": [<br/>    {<br/>      "id": 1,<br/>      "timestamp": "2025-12-08T13:38:49.656Z",<br/>      "userId": 1,<br/>      "action": "CREATE",<br/>      "tableName": "items",<br/>      "recordId": 2,<br/>      "newValue": {<br/>        "id": 1,<br/>        "name": "Milk",<br/>        "subtype": "UHT",<br/>        "amount": 2,<br/>        "location": "Fridge",<br/>        "minimum": 1<br/>      }<br/>    }<br/>  ]<br/>}</pre> |

# Oauth

| Method | URI | Description | Request | Response |
| - | - | - | - | - |
| GET | /oauth/:provider | Redirects the user to the provider's authorization page. |   | 301 <pre>{}</pre><br/><br/>400 <pre>{}</pre> |
|   |   |   |   |   |
| GET | /oauth/callback/:provider | Handles the callback from the provider after user authorization. |   | 200 <pre>{<br/>  "message": "OAuth flow successful. User data fetched.",<br/>  "userData": {<br/>    "provider": "authentik",<br/>    "providerId": "546378265hfadsbtz43875t",<br/>    "name": "Max Musterman",<br/>    "email": "max.musterman@example.com"<br/>  }<br/>}</pre><br/><br/>400 <pre>{}</pre><br/><br/>500 <pre>{}</pre> |